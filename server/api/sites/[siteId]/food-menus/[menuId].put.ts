import { eq } from 'drizzle-orm'

/** Save a whole menu: its name, intro, note at the bottom, and every section and item. */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    const menu = await requireFoodMenu(site.id, getRouterParam(event, 'menuId')!)
    const b = await readBody<Record<string, unknown>>(event)
    const [row] = await useDb().update(schema.foodMenus)
        .set({ ...cleanFoodMenuInput(b ?? {}), sections: cleanFoodSections(b?.sections), updatedAt: new Date() })
        .where(eq(schema.foodMenus.id, menu.id))
        .returning()
    return toFoodMenu(row!)
})
