/** Signs this browser out */
export default defineEventHandler(async (event) => {
    await requireCustomerSite(event)
    requireSameOriginHost(event)
    await endCustomerSession(event)
    return { ok: true }
})
