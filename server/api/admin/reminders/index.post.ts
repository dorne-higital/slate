/** Adds a reminder: { text, link?, showFrom: 'YYYY-MM-DD' }. Platform admins only */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    return addReminder(await readBody(event))
})
