/** The site's food and drink menus, in order, hidden items included (for the CMS). */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!)
    return (await siteFoodMenus(site.id)).map(toFoodMenu)
})
