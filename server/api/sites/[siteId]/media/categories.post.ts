import { eq, sql } from 'drizzle-orm'

/** Rename a portfolio category on every picture, or remove it from all of them (`to` empty). */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    const b = await readBody<{ from?: unknown, to?: unknown }>(event)
    const from = cleanMediaCategory(b?.from)
    const to = cleanMediaCategory(b?.to)
    if (!from) throw createError({ statusCode: 400, statusMessage: 'Choose a category first.' })
    // Take the old name off, then put the new one on where it isn't already (merging two categories works too)
    await useDb().update(schema.media)
        .set({
            categories: to
                ? sql`(select json_group_array(c) from (
                    select value as c from json_each(${schema.media.categories}) where lower(value) <> lower(${from})
                    union all
                    select ${to} where not exists (select 1 from json_each(${schema.media.categories}) where lower(value) = lower(${to}) and lower(value) <> lower(${from}))))`
                : sql`(select json_group_array(value) from json_each(${schema.media.categories}) where lower(value) <> lower(${from}))`
        })
        .where(sql`${schema.media.siteId} = ${site.id} and exists (select 1 from json_each(${schema.media.categories}) where lower(value) = lower(${from}))`)
    const rows = await useDb().select().from(schema.media).where(eq(schema.media.siteId, site.id))
    return { categories: mediaCategoriesOf(rows) }
})
