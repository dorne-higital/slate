import { and, asc, eq } from 'drizzle-orm'

type FoodMenuRow = typeof schema.foodMenus.$inferSelect

export function toFoodMenu(r: FoodMenuRow): FoodMenu & { updatedAt: string } {
    return { id: r.id, name: r.name, intro: r.intro, footnote: r.footnote, sections: r.sections ?? [], updatedAt: r.updatedAt.toISOString() }
}

export async function siteFoodMenus(siteId: string) {
    return useDb().select().from(schema.foodMenus).where(eq(schema.foodMenus.siteId, siteId)).orderBy(asc(schema.foodMenus.position), asc(schema.foodMenus.createdAt))
}

/** Menus as visitors see them: hidden items left out */
export async function liveFoodMenus(siteId: string): Promise<FoodMenu[]> {
    return (await siteFoodMenus(siteId)).map((r) => {
        const { updatedAt: _, ...menu } = toFoodMenu(r)
        return { ...menu, sections: menu.sections.map(s => ({ ...s, items: s.items.filter(i => !i.hidden) })) }
    })
}

export async function requireFoodMenu(siteId: string, id: string) {
    if (!isUuid(id)) throw createError({ statusCode: 404, statusMessage: 'Menu not found' })
    const row = await useDb().query.foodMenus.findFirst({ where: and(eq(schema.foodMenus.id, id), eq(schema.foodMenus.siteId, siteId)) })
    if (!row) throw createError({ statusCode: 404, statusMessage: 'Menu not found' })
    return row
}
