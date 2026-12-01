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
                ? sql`array(select distinct on (lower(c)) c from unnest(array_append(array(select c from unnest(${schema.media.categories}) c where lower(c) <> lower(${from})), ${to}::text)) c)`
                : sql`array(select c from unnest(${schema.media.categories}) c where lower(c) <> lower(${from}))`
        })
        .where(sql`${schema.media.siteId} = ${site.id} and exists (select 1 from unnest(${schema.media.categories}) c where lower(c) = lower(${from}))`)
    const rows = await useDb().select().from(schema.media).where(eq(schema.media.siteId, site.id))
    return { categories: mediaCategoriesOf(rows) }
})
