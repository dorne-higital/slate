/** The database cost card: this month's Neon usage and estimated cost, and the limit it warns past. Platform admins only. */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    requirePlatformAdmin(user)
    const [usage, budget] = await Promise.all([neonUsage(getQuery(event).fresh === '1'), dbBudget()])
    return { setUp: usage !== null, usage, budget }
})
