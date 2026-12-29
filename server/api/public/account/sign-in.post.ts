/** The button on the page the emailed link opens: uses up the link and signs them in */
export default defineEventHandler(async (event) => {
    const site = await requireCustomerSite(event)
    requireSameOriginHost(event)
    const body = await readBody<{ token?: unknown }>(event).catch(() => null)
    const customer = await useSignInToken(site, typeof body?.token === 'string' ? body.token : '')
    if (!customer) throw createError({ statusCode: 400, statusMessage: 'That link has expired or been used already. Ask for a new one below.' })
    await startCustomerSession(event, site, customer)
    return { ok: true }
})
