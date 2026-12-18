import { and, eq, max } from 'drizzle-orm'

/**
 * Pages › Privacy policy.
 *   { action: 'own' }       copies the policy Slate writes into a normal, published page at /privacy to edit
 *   { action: 'off' | 'on' } stops or starts Slate writing one (admins)
 */
export default defineEventHandler(async (event) => {
    const siteId = getRouterParam(event, 'siteId')!
    const { action } = await readBody<{ action?: string }>(event)
    const db = useDb()

    if (action === 'off' || action === 'on') {
        const { site } = await requireSiteAccess(event, siteId, 'admin')
        const { privacyPolicy: _, ...rest } = site.seo ?? {}
        const seo: SiteSeo = action === 'off' ? { ...rest, privacyPolicy: 'off' } : rest
        await db.update(schema.sites).set({ seo, updatedAt: new Date() }).where(eq(schema.sites.id, site.id))
        return { ok: true }
    }
    if (action !== 'own') throw createError({ statusCode: 400, statusMessage: 'Choose what to do with the privacy policy' })

    const { site, user } = await requireSiteAccess(event, siteId, 'editor')
    const had = await db.query.pages.findFirst({ where: and(eq(schema.pages.siteId, site.id), eq(schema.pages.path, PRIVACY_PATH)), columns: { id: true } })
    if (had) throw createError({ statusCode: 409, statusMessage: 'This site already has a privacy policy page. Edit it in Pages.' })
    await requirePageRoom(site)
    const blocks = (await privacyPolicyBlocks(site)).map(b => ({ ...b, id: crypto.randomUUID() }))
    const [{ last } = { last: 0 }] = await db.select({ last: max(schema.pages.position) }).from(schema.pages).where(eq(schema.pages.siteId, site.id))
    const [page] = await db.insert(schema.pages).values({
        siteId: site.id, title: PRIVACY_TITLE, path: PRIVACY_PATH, position: (last ?? 0) + 1, status: 'published',
        blocks, publishedBlocks: blocks, publishedAt: new Date(), updatedBy: user.id,
        seoDescription: `How ${site.name} uses the personal information collected through this website.`
    }).returning({ id: schema.pages.id })
    return { pageId: page!.id }
})
