/** A platform admin's saved view of an admin list (filters, search, sort) */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    requirePlatformAdmin(user)
    const name = getRouterParam(event, 'name')
    if (!isAdminViewName(name)) throw createError({ statusCode: 404, statusMessage: 'Page not found' })
    return loadAdminView(name, user.id)
})
