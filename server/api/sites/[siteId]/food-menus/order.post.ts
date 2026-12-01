import { and, eq } from 'drizzle-orm'

/** Put the site's menus in a new order (the order Menu blocks show them as tabs). */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    const b = await readBody<{ ids?: unknown }>(event)
    const ids = Array.isArray(b?.ids) ? b.ids.filter(isUuid).slice(0, 30) : []
    const db = useDb()
    if (ids.length) {
        await db.batch(ids.map((id, position) => db.update(schema.foodMenus).set({ position }).where(and(eq(schema.foodMenus.id, id), eq(schema.foodMenus.siteId, site.id)))) as [any, ...any[]])
    }
    return (await siteFoodMenus(site.id)).map(toFoodMenu)
})
