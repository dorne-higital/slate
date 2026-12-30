/** Marks a reminder done (or deletes one that hasn't come up yet). Platform admins only */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    return removeReminder(getRouterParam(event, 'id')!)
})
