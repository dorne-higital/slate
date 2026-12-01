import { eq } from 'drizzle-orm'

/** Delete a menu. Menu blocks that showed it show the site's other menus instead. */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    const menu = await requireFoodMenu(site.id, getRouterParam(event, 'menuId')!)
    await useDb().delete(schema.foodMenus).where(eq(schema.foodMenus.id, menu.id))
    return { ok: true }
})
