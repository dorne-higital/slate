/** Ends the plan of whoever pays for this site: now, or at the end of the period they've paid for. */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    const site = await adminBillingSite(event)
    const { when } = await readBody<{ when?: string }>(event)
    if (when !== 'now' && when !== 'period') throw createError({ statusCode: 400, statusMessage: 'Pick when the plan ends' })
    await endClientPlan(site.billingUserId!, when)
    return { ok: true }
})
