/** Chooses a password from a login link, signs them in, and says which site to open. */
export default defineEventHandler(async (event) => {
    const b = await readBody<{ token?: string, password?: string }>(event)
    const password = typeof b.password === 'string' ? b.password : ''
    if (password.length < 10) throw createError({ statusCode: 400, statusMessage: 'Your password needs at least 10 characters' })
    if (password.length > 128) throw createError({ statusCode: 400, statusMessage: 'Your password can be up to 128 characters' })
    const app = await applicationForToken(b.token)
    if (!app) throw createError({ statusCode: 410, statusMessage: 'This link has been used or has run out. Ask us for a new one at hello@slatecms.co.uk.' })
    await acceptLoginLink(app, password)
    const signedIn = await useAuth().api.signInEmail({ body: { email: app.email, password }, headers: event.headers, returnHeaders: true })
    for (const cookie of signedIn.headers.getSetCookie()) appendResponseHeader(event, 'set-cookie', cookie)
    return { siteId: app.siteId }
})
