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
    const db = useDb()
    const add = cleanMediaCategory(b.addCategory)
    const remove = cleanMediaCategory(b.removeCategory)
    const rows: (typeof schema.media.$inferSelect)[] = []
    // D1 takes at most 100 values a query, so the files go in pieces
    for (const part of inChunks(ids)) {
        const where = and(eq(schema.media.siteId, site.id), inArray(schema.media.id, part))
        if (typeof b.favourite === 'boolean') await db.update(schema.media).set({ favourite: b.favourite }).where(where)
        // Added only where the picture doesn't already have it (ignoring case), and only up to 20 categories a picture
        if (add) {
            await db.update(schema.media)
                .set({ categories: sql`json_insert(${schema.media.categories}, '$[#]', ${add})` })
                .where(and(where, sql`not exists (select 1 from json_each(${schema.media.categories}) where lower(value) = lower(${add}))`, sql`json_array_length(${schema.media.categories}) < 20`))
        }
        if (remove) {
            await db.update(schema.media)
                .set({ categories: sql`(select json_group_array(value) from json_each(${schema.media.categories}) where lower(value) <> lower(${remove}))` })
                .where(where)
        }
        rows.push(...await db.select().from(schema.media).where(where))
    }
    return rows.map(toMediaItem)
})
