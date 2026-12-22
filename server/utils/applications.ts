import { and, eq, isNull } from 'drizzle-orm'

/**
 * Applications (slatecms.co.uk/get-started) → accounts Dan creates. Step 1 makes the account and site without
 * emailing anyone; Dan builds the site; step 2 sends a one-use login link that lets them choose a password.
 */
const LINK_DAYS = 7

async function sha256(value: string) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
    return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export function randomToken() {
    const bytes = crypto.getRandomValues(new Uint8Array(32))
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/**
 * Saves an application (Get started form or the enquiry chat on slatecms.co.uk). A repeat from the same email while
 * the last one is still new updates that one; a new one emails the platform admins.
 */
export async function saveApplication(a: Application, opts: { source?: unknown, logo?: { key: string, type: string }, via?: string } = {}) {
    const db = useDb()
    const [open] = await db.select({ id: schema.applications.id }).from(schema.applications)
        .where(and(eq(schema.applications.email, a.email), eq(schema.applications.status, 'new')))
    const fields: Partial<typeof schema.applications.$inferInsert> & { name: string, business: string, answers: Application } = { name: a.name, business: a.business, answers: a, updatedAt: new Date() }
    if (opts.logo) {
        fields.logoKey = opts.logo.key
        fields.logoType = opts.logo.type
    }
    if (open) {
        await db.update(schema.applications).set(fields).where(eq(schema.applications.id, open.id))
        return { isNew: false }
    }
    await db.insert(schema.applications).values({ ...fields, email: a.email, source: cleanSource(opts.source) })
    const facts = [
        a.need && `Needs: ${a.need}`,
        a.pageCount && `Pages: ${a.pageCount}`,
        a.budget && `Budget: ${a.budget}`,
        a.timing && `When: ${a.timing}`,
        a.demo && `Liked the demo: ${a.demo}`
    ].filter(Boolean)
    const lines = [
        `${a.name} <${a.email}>${a.phone ? `, ${a.phone}` : ''}`,
        [a.business, a.town].filter(Boolean).join(', '),
        ...facts,
        '',
        ...[a.about, a.extra].filter(Boolean).flatMap(t => [t, '']),
        'Review it in Admin → Applications.'
    ]
    await alertPlatformAdmins(`New application${opts.via ? ` (${opts.via})` : ''}: ${a.business}`, lines.join('\n')).catch(() => {})
    return { isNew: true }
}

export async function findApplication(id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null
    return (await useDb().select().from(schema.applications).where(eq(schema.applications.id, id)))[0] ?? null
}

/** Makes the account (email already confirmed, no usable password, no emails sent) and the site, billed to them. */
/** `hiddenSections`: the CMS sections to start hidden (Dan's choice); missing = the defaults for their kind of business */
export async function createAccountFromApplication(app: typeof schema.applications.$inferSelect, hiddenSections?: unknown) {
    if (app.userId) throw createError({ statusCode: 409, statusMessage: 'This application already has an account.' })
    const ctx = await useAuth().$context
    if (await ctx.internalAdapter.findUserByEmail(app.email)) {
        throw createError({ statusCode: 409, statusMessage: `${app.email} already has a Slate account. Add them to a site from People instead.` })
    }
    const user = await ctx.internalAdapter.createUser({ name: app.name, email: app.email, emailVerified: true }, { method: 'admin' })
    // A password nobody knows, so the account has a login to replace when they choose theirs
    await ctx.internalAdapter.linkAccount({ providerId: 'credential', accountId: user.id, userId: user.id, password: await ctx.password.hash(randomToken()) })
    if (app.source) await useDb().update(schema.user).set({ signupSource: app.source }).where(eq(schema.user.id, user.id))
    await startTrial(user.id)
    // The pages they asked for (Home, their chosen pages, Contact), on their kind of business's layout
    const answers = { ...app.answers, sectorOther: app.answers.sectorOther ?? '', pages: app.answers.pages ?? [] }
    const siteId = await createSite({
        name: app.business, slug: await freeSlug(slugify(app.business) || 'site'), layout: businessLayout(app.answers.sector), userId: user.id,
        pages: (formId, photos) => applicationPages(answers, formId, photos),
        business: { phone: app.answers.phone ?? '', email: app.answers.email ?? app.email, address: app.answers.town ?? '' },
        hiddenSections: hiddenSections === undefined ? defaultHiddenSections(app.answers.sector) : cleanHiddenSections(hiddenSections)
    })
    // A demo they liked on the front page sets the look instead of the form's palette (still on the front page, or it's skipped)
    const demo = await showcaseBySlug(app.answers.demo)
    // The look they picked in the form (a starting palette, then their own tweaks) and their logo, on top of the layout's
    const preset = THEME_PRESETS.find(p => p.name === app.answers.palette)
    const look: SiteTheme = demo ? {} : { ...(preset?.theme ?? {}), ...(app.answers.theme ?? {}) }
    if (app.logoKey) {
        const data = await useMediaStorage().getItemRaw(app.logoKey).catch(() => null) as Uint8Array | null
        const kind = data ? sniffType(data) : null
        if (data && kind) {
            const id = crypto.randomUUID()
            const key = `${siteId}/${id}.${kind.ext}`
            await useMediaStorage().setItemRaw(key, data)
            await useDb().insert(schema.media).values({ id, siteId, key, filename: `${slugify(app.business) || 'logo'}-logo.${kind.ext}`, contentType: kind.type, size: data.length, alt: `${app.business} logo`, uploadedBy: user.id })
            look.logo = mediaUrl(key)
        }
    }
    if (Object.keys(look).length) {
        const [site] = await useDb().select({ theme: schema.sites.theme }).from(schema.sites).where(eq(schema.sites.id, siteId))
        await useDb().update(schema.sites).set({ theme: cleanTheme({ ...(site?.theme ?? {}), ...look }), updatedAt: new Date() }).where(eq(schema.sites.id, siteId))
    }
    if (demo) await applyDemoDesign(demo.siteId, siteId)
    await useDb().update(schema.applications)
        .set({ status: 'approved', userId: user.id, siteId, decidedAt: new Date(), updatedAt: new Date() })
        .where(eq(schema.applications.id, app.id))
    return { userId: user.id, siteId }
}

/** A fresh one-use login link (7 days), emailed to them. Their free trial starts now. Returns the link for Dan too. */
export async function sendApplicationLoginLink(app: typeof schema.applications.$inferSelect) {
    if (!app.userId) throw createError({ statusCode: 409, statusMessage: 'Create their account and site first.' })
    const token = randomToken()
    const link = appUrl(`/welcome?token=${token}`)
    await useDb().update(schema.applications).set({
        status: 'invited', loginTokenHash: await sha256(token), loginTokenExpires: new Date(Date.now() + LINK_DAYS * 86400000),
        invitedAt: new Date(), updatedAt: new Date()
    }).where(eq(schema.applications.id, app.id))
    // The trial counts from when they get the site, not from when Dan started building it
    await useDb().update(schema.billingAccounts)
        .set({ trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 86400000) })
        .where(and(eq(schema.billingAccounts.userId, app.userId), isNull(schema.billingAccounts.stripeSubscriptionId)))
    const emailed = await sendWelcomeEmail(app.email, app.name, app.business, link).then(() => true).catch(() => false)
    return { link, emailed }
}

/** The application a login link belongs to, if it's unused and in date. */
export async function applicationForToken(token: unknown) {
    if (typeof token !== 'string' || token.length < 30 || token.length > 100) return null
    const [app] = await useDb().select().from(schema.applications).where(eq(schema.applications.loginTokenHash, await sha256(token)))
    if (!app?.userId || !app.loginTokenExpires || app.loginTokenExpires.getTime() < Date.now()) return null
    return app
}

/** Sets their password, uses up the link. */
export async function acceptLoginLink(app: typeof schema.applications.$inferSelect, password: string) {
    const ctx = await useAuth().$context
    const hash = await ctx.password.hash(password)
    if (await ctx.internalAdapter.findCredentialAccount(app.userId!)) await ctx.internalAdapter.updatePassword(app.userId!, hash)
    else await ctx.internalAdapter.createAccount({ userId: app.userId!, providerId: 'credential', accountId: app.userId!, password: hash })
    await useDb().update(schema.applications).set({ loginTokenHash: null, loginTokenExpires: null, updatedAt: new Date() }).where(eq(schema.applications.id, app.id))
}

/**
 * Deletes an application (and its uploaded logo). With `withAccount`, also the account and site made from it,
 * but only when that account is nothing but this applicant: not an admin, on no other site, paying for no other site.
 */
export async function deleteApplication(app: typeof schema.applications.$inferSelect, withAccount: boolean) {
    const db = useDb()
    const storage = useMediaStorage()
    let account = false
    let site = false
    if (withAccount && app.userId) {
        const [u] = await db.select().from(schema.user).where(eq(schema.user.id, app.userId))
        if (u) {
            const memberships = await db.select({ siteId: schema.siteMembers.siteId }).from(schema.siteMembers).where(eq(schema.siteMembers.userId, u.id))
            const billed = await db.select({ id: schema.sites.id }).from(schema.sites).where(eq(schema.sites.billingUserId, u.id))
            const others = [...memberships.map(m => m.siteId), ...billed.map(b => b.id)].filter(id => id !== app.siteId)
            if (u.isPlatformAdmin || others.length) {
                throw createError({ statusCode: 409, statusMessage: `${u.email} is on other sites too, so their account wasn’t deleted. Untick “also delete their account” to remove just the application.` })
            }
            if (app.siteId) {
                const otherPeople = (await db.select({ userId: schema.siteMembers.userId }).from(schema.siteMembers).where(eq(schema.siteMembers.siteId, app.siteId))).filter(m => m.userId !== u.id)
                if (otherPeople.length) throw createError({ statusCode: 409, statusMessage: 'Other people have been added to this site, so it wasn’t deleted. Remove them first.' })
                const files = await db.select({ key: schema.media.key }).from(schema.media).where(eq(schema.media.siteId, app.siteId))
                const domains = await db.select({ cloudflareId: schema.domains.cloudflareId }).from(schema.domains).where(eq(schema.domains.siteId, app.siteId))
                for (const d of domains) if (d.cloudflareId) await deleteCustomHostname(d.cloudflareId).catch(() => {})
                await db.delete(schema.sites).where(eq(schema.sites.id, app.siteId))
                for (const f of files) await storage.removeItem(f.key).catch(() => {})
                site = true
            }
            await db.batch([
                db.delete(schema.session).where(eq(schema.session.userId, u.id)),
                db.delete(schema.account).where(eq(schema.account.userId, u.id)),
                db.delete(schema.billingAccounts).where(eq(schema.billingAccounts.userId, u.id)),
                db.delete(schema.user).where(eq(schema.user.id, u.id))
            ])
            account = true
        }
    }
    await db.delete(schema.applications).where(eq(schema.applications.id, app.id))
    if (app.logoKey) await storage.removeItem(app.logoKey).catch(() => {})
    return { application: true, account, site }
}
