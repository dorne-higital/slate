import { and, asc, eq } from 'drizzle-orm'

/** The site's events for the Events screen, with places taken on dates still to come */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!)
    const rows = await useDb().select().from(schema.pages)
        .where(and(eq(schema.pages.siteId, site.id), eq(schema.pages.kind, 'event')))
        .orderBy(asc(schema.pages.position), asc(schema.pages.createdAt))
    const taken = await placesTaken(site.id, rows.filter(r => eventMetaOf(r).places).map(r => r.id))
    return rows.map(r => toEditorEvent(r, taken.get(r.id)))
})
