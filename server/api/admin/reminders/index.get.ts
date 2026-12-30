/** The admin's reminders: due (shown in Today's Needs you) and upcoming. Platform admins only */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    return remindersNow()
})
