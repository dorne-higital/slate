/** Who a login link is for, so the welcome page can greet them. 410 when it's used up or out of date. */
export default defineEventHandler(async (event) => {
    const app = await applicationForToken(getQuery(event).token)
    if (!app) throw createError({ statusCode: 410, statusMessage: 'This link has been used or has run out. Ask us for a new one at hello@slatecms.co.uk.' })
    return { name: app.name, email: app.email, business: app.business }
})
