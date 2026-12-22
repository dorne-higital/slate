/** Sets the monthly amount (USD) the database cost card warns past; 0 turns the warning off. Platform admins only. */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    requirePlatformAdmin(user)
    const body = await readBody<{ amount?: unknown } | null>(event).catch(() => null)
    const amount = Number(body?.amount)
    if (!Number.isFinite(amount) || amount < 0 || amount > 100000) throw createError({ statusCode: 400, statusMessage: 'Enter an amount in dollars, like 20, or 0 for no limit.' })
    await saveDbBudget(Math.round(amount * 100) / 100)
    return { budget: Math.round(amount * 100) / 100 }
})
