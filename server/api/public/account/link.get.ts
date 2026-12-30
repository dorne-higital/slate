/** The link in the sign-in email: signs them in and goes straight to their account, or back to ask for a new link */
export default defineEventHandler(async (event) => {
    const site = await requireCustomerSite(event)
    // The code is in the address, so it mustn't travel on to anywhere else
    setResponseHeader(event, 'referrer-policy', 'no-referrer')
    const t = getQuery(event).t
    const customer = await useSignInToken(site, typeof t === 'string' ? t : '')
    if (!customer) return sendRedirect(event, '/account?link=expired', 302)
    await startCustomerSession(event, site, customer)
    return sendRedirect(event, '/account', 302)
})
