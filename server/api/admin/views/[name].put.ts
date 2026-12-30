/** Saves a platform admin's view of an admin list, so it's the same on every device they sign in on */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    requirePlatformAdmin(user)
    const name = getRouterParam(event, 'name')
    if (!isAdminViewName(name)) throw createError({ statusCode: 404, statusMessage: 'Page not found' })
    return saveAdminView(name, user.id, await readBody(event))
})
