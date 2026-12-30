/** Signs them in with a sign-in link's code (the emailed link itself goes to link.get.ts) */
export default defineEventHandler(async (event) => {
    const site = await requireCustomerSite(event)
    requireSameOriginHost(event)
    const body = await readBody<{ token?: unknown }>(event).catch(() => null)
    const customer = await useSignInToken(site, typeof body?.token === 'string' ? body.token : '')
    if (!customer) throw createError({ statusCode: 400, statusMessage: 'That link has expired. Ask for a new one below.' })
    await startCustomerSession(event, site, customer)
    return { ok: true }
})
