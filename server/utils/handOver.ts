import { and, eq } from 'drizzle-orm'

/**
 * Hands a site Slate built over to the business it's for: their account (made if they're new), owner of the site,
 * and the person who pays for it, on the normal free trial. The admin doing it stays on the site as an admin.
 * New people get the same one-use login link as applicants (it shows in Admin → Applications too).
 */
export async function handOverSite(site: typeof schema.sites.$inferSelect, actor: { id: string }, input: HandOver) {
    const db = useDb()
    if (site.deletedAt) throw createError({ statusCode: 409, statusMessage: 'Restore this site first.' })
    if (site.billingUserId) {
        const [payer] = await db.select({ email: schema.user.email, isPlatformAdmin: schema.user.isPlatformAdmin }).from(schema.user).where(eq(schema.user.id, site.billingUserId))
        if (payer && !payer.isPlatformAdmin) throw createError({ statusCode: 409, statusMessage: `${payer.email} already looks after this site and pays for it.` })
    }

    const ctx = await useAuth().$context
    const found = await ctx.internalAdapter.findUserByEmail(input.email)
    let user = found?.user ?? null
    if (user && (user as { isPlatformAdmin?: boolean }).isPlatformAdmin) throw createError({ statusCode: 400, statusMessage: 'That’s a Slate admin account. Use the business’s own email.' })
    const isNew = !user
    if (!user) {
        user = await ctx.internalAdapter.createUser({ name: input.name, email: input.email, emailVerified: true }, { method: 'admin' })
        // A password nobody knows, replaced when they choose theirs from the login link
        await ctx.internalAdapter.linkAccount({ providerId: 'credential', accountId: user.id, userId: user.id, password: await ctx.password.hash(randomToken()) })
    }
    await startTrial(user.id)

    await db.batch([
        db.insert(schema.siteMembers).values({ siteId: site.id, userId: user.id, role: 'owner' })
            .onConflictDoUpdate({ target: [schema.siteMembers.siteId, schema.siteMembers.userId], set: { role: 'owner' } }),
        db.update(schema.siteMembers).set({ role: 'admin' })
            .where(and(eq(schema.siteMembers.siteId, site.id), eq(schema.siteMembers.userId, actor.id), eq(schema.siteMembers.role, 'owner'))),
        db.update(schema.sites).set({
            billingUserId: user.id,
            ...(input.goLive ? { theme: withoutPreviewStrip(site.theme) } : {}),
            updatedAt: new Date()
        }).where(eq(schema.sites.id, site.id))
    ])
    if (input.goLive) await db.update(schema.pages).set({ noIndex: false }).where(eq(schema.pages.siteId, site.id))
    await syncExtraSites(user.id).catch(err => console.error('[billing] extra sites sync failed', err))

    if (!isNew) return { existing: true, link: null, emailed: false }
    // Recorded as an approved application so the welcome page and its login link work as they do for applicants
    const blank: Application = {
        name: input.name, email: input.email, phone: '', business: site.name, sector: '', sectorOther: '', town: '', website: '', about: '',
        pages: [], domain: '', domainName: '', plan: '', extra: 'Handed over from a site Slate built', palette: '', theme: {}, colours: '', logo: ''
    }
    const [app] = await db.insert(schema.applications).values({
        status: 'approved', email: input.email, name: input.name, business: site.name, answers: blank,
        userId: user.id, siteId: site.id, decidedAt: new Date()
    }).returning()
    const { link, emailed } = await sendApplicationLoginLink(app!)
    return { existing: false, link, emailed }
}
