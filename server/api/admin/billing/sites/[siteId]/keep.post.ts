/** Undoes a plan that's set to end, for whoever pays for this site. */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    const site = await adminBillingSite(event)
    await keepClientPlan(site.billingUserId!)
    return { ok: true }
})
