import { eq, max } from 'drizzle-orm'

/** Creates a draft page, optionally underneath another one (/services → /services/sofas). */
export default defineEventHandler(async (event) => {
    const { site, user } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    await requirePageRoom(site)
    const body = await readBody<{ title?: string, parentId?: string | null }>(event)
    const title = String(body.title ?? '').trim().slice(0, 120)
    if (!title) throw createError({ statusCode: 400, statusMessage: 'Give the page a title' })

    const db = useDb()
    const { parentId, path } = await newPagePath(site.id, title, body.parentId)

    const [{ last } = { last: 0 }] = await db.select({ last: max(schema.pages.position) }).from(schema.pages).where(eq(schema.pages.siteId, site.id))
    const blocks = [newBlock('hero')]
    ;(blocks[0]!.props as Record<string, unknown>).heading = title

    const [page] = await db.insert(schema.pages).values({
        siteId: site.id, parentId, title, path, position: (last ?? 0) + 1, status: 'draft', blocks, updatedBy: user.id
    }).returning()
    return toEditorPage(page!)
})
