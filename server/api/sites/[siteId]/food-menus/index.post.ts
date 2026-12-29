/** A new food or drink menu, empty or copied from another of the site's menus. Only where the plan includes them. */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    await requireWithinPlan(site, l => l.foodMenus, 'Food and drink menus aren’t included in your plan.')
    const b = await readBody<{ name?: unknown, copyFrom?: unknown }>(event)
    const existing = await siteFoodMenus(site.id)
    if (existing.length >= 30) throw createError({ statusCode: 400, statusMessage: 'A site can have up to 30 menus. Delete one you no longer use first.' })
    const source = typeof b?.copyFrom === 'string' ? existing.find(m => m.id === b.copyFrom) : undefined
    const { name } = cleanFoodMenuInput({ name: b?.name ?? (source ? `${source.name} (copy)` : '') })
    // A copy gets fresh ids, so the two menus never share an item
    const sections = source ? cleanFoodSections(source.sections.map(s => ({ ...s, id: undefined, items: s.items.map(i => ({ ...i, id: undefined })) }))) : []
    const [row] = await useDb().insert(schema.foodMenus).values({
        siteId: site.id,
        name,
        intro: source?.intro ?? '',
        footnote: source?.footnote ?? 'Please tell us about any allergies before you order.',
        sections,
        position: existing.length
    }).returning()
    return toFoodMenu(row!)
})
