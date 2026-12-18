import { and, eq } from 'drizzle-orm'

/**
 * Where a new page with this title goes: under its parent (/services → /services/sofas), with -2, -3… added when
 * the address is taken. Throws a 400 when the parent isn't one of the site's pages.
 */
export async function newPagePath(siteId: string, title: string, parentIdIn?: string | null) {
    const db = useDb()
    let parentPath = ''
    let parentId: string | null = null
    if (parentIdIn) {
        if (!isUuid(parentIdIn)) throw createError({ statusCode: 400, statusMessage: 'That parent page doesn’t exist' })
        const parent = await db.query.pages.findFirst({ where: and(eq(schema.pages.id, parentIdIn), eq(schema.pages.siteId, siteId)) })
        if (!parent) throw createError({ statusCode: 400, statusMessage: 'That parent page doesn’t exist' })
        parentId = parent.id
        parentPath = parent.path === '/' ? '' : parent.path
    }
    let base = `${parentPath}/${slugify(title) || 'page'}`
    // The blog lives at /blog, so a page can't
    if (base === BLOG_PATH || base.startsWith(`${BLOG_PATH}/`)) base = base.replace(BLOG_PATH, `${BLOG_PATH}-page`)
    let path = base
    for (let n = 2; await db.query.pages.findFirst({ where: and(eq(schema.pages.siteId, siteId), eq(schema.pages.path, path)), columns: { id: true } }); n++) {
        path = `${base}-${n}`
    }
    return { parentId, path }
}
