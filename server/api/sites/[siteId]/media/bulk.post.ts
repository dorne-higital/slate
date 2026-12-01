import { and, eq, inArray, sql } from 'drizzle-orm'

/**
 * Change several files at once from the media library: star or unstar them, or add them to (or take them out of)
 * a portfolio category.
 */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    const b = await readBody<{ ids?: unknown, favourite?: unknown, addCategory?: unknown, removeCategory?: unknown }>(event)
    const ids = [...new Set(Array.isArray(b?.ids) ? b.ids.filter(isUuid) : [])].slice(0, 500)
    if (!ids.length) throw createError({ statusCode: 400, statusMessage: 'Choose some files first.' })
    const where = and(eq(schema.media.siteId, site.id), inArray(schema.media.id, ids))
    const db = useDb()

    if (typeof b.favourite === 'boolean') await db.update(schema.media).set({ favourite: b.favourite }).where(where)
    const add = cleanMediaCategory(b.addCategory)
    // Added only where the picture doesn't already have it (ignoring case), and only up to 20 categories a picture
    if (add) {
        await db.update(schema.media)
            .set({ categories: sql`array_append(${schema.media.categories}, ${add}::text)` })
            .where(and(where, sql`not exists (select 1 from unnest(${schema.media.categories}) c where lower(c) = lower(${add}))`, sql`cardinality(${schema.media.categories}) < 20`))
    }
    const remove = cleanMediaCategory(b.removeCategory)
    if (remove) {
        await db.update(schema.media)
            .set({ categories: sql`array(select c from unnest(${schema.media.categories}) c where lower(c) <> lower(${remove}))` })
            .where(where)
    }
    const rows = await db.select().from(schema.media).where(where)
    return rows.map(toMediaItem)
})
