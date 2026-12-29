/** "Email me a sign-in link". Always answers the same, so it never says whether someone has an account */
export default defineEventHandler(async (event) => {
    const site = await requireCustomerSite(event)
    requireSameOriginHost(event)
    const body = await readBody<{ email?: unknown }>(event).catch(() => null)
    const email = normaliseEmail(body?.email)
    if (!email) throw createError({ statusCode: 400, statusMessage: 'Enter your email address, like name@example.com.' })
    await sendSignInLink(event, site, email)
    return { ok: true, email }
})
