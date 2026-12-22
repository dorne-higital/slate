/** Keep my plan: undoes a cancel before the end date. */
export default defineEventHandler(async (event) => {
    const { site, user } = await requirePayer(event)
    const { account } = await loadPayer(user.id)
    if (!account?.cancelAtPeriodEnd) return { ok: true }
    await keepClientPlan(user.id)
    await alertPlatformAdmins(`${site.name} kept their plan`, `${user.name} (${user.email}) changed their mind and kept the plan for ${site.name}.`).catch(() => {})
    return { ok: true }
})
