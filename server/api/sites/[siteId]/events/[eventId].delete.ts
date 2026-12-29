import { eq } from 'drizzle-orm'

/** Deletes the event and its page. Enquiries stay in Forms. */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    const row = await requireEvent(site.id, getRouterParam(event, 'eventId')!)
    await useDb().delete(schema.pages).where(eq(schema.pages.id, row.id))
    return { ok: true }
})
