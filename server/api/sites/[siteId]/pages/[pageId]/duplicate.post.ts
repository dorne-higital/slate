import { and, eq, max } from 'drizzle-orm'

/** Copies a page (its draft content and search settings) into a new draft page with a new title. */
export default defineEventHandler(async (event) => {
    const { site, user } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    const pageId = getRouterParam(event, 'pageId')!
    if (!isUuid(pageId)) throw createError({ statusCode: 404, statusMessage: 'Page not found' })
    const db = useDb()
    const source = await db.query.pages.findFirst({ where: and(eq(schema.pages.id, pageId), eq(schema.pages.siteId, site.id)) })
    if (!source) throw createError({ statusCode: 404, statusMessage: 'Page not found' })
    if (source.kind !== 'page') throw createError({ statusCode: 400, statusMessage: 'Only ordinary pages can be duplicated.' })

    const body = await readBody<{ title?: string, parentId?: string | null }>(event)
    const title = String(body.title ?? '').trim().slice(0, 120)
    if (!title) throw createError({ statusCode: 400, statusMessage: 'Give the new page a title' })
    await requirePageRoom(site)
    const { parentId, path } = await newPagePath(site.id, title, body.parentId)

    // Fresh block ids, so the two pages never share one
    const blocks = (source.blocks ?? []).map(b => ({ ...structuredClone(b), id: crypto.randomUUID() }))
    const [{ last } = { last: 0 }] = await db.select({ last: max(schema.pages.position) }).from(schema.pages).where(eq(schema.pages.siteId, site.id))
    const [page] = await db.insert(schema.pages).values({
        siteId: site.id, parentId, title, path, position: (last ?? 0) + 1, status: 'draft', blocks,
        seoDescription: source.seoDescription, shareImage: source.shareImage, noIndex: source.noIndex, updatedBy: user.id
    }).returning({ id: schema.pages.id })
    return { id: page!.id }
})
