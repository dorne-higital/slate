/** Changes a reminder's message, link or date. Platform admins only */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    return changeReminder(getRouterParam(event, 'id')!, await readBody(event))
})
