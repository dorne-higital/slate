/**
 * Emails › Send me a test: sends one customer email, as it is on screen (saved or not), to the person signed in,
 * with made-up details. Admins only, at most one every 20 seconds per person.
 */
const lastSent = new Map<string, number>()

export default defineEventHandler(async (event) => {
    const { site, user } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'admin')
    const body = await readBody<{ key?: string, emails?: unknown }>(event)
    const key = CUSTOMER_EMAILS.find(e => e.key === body.key)?.key
    if (!key) throw createError({ statusCode: 400, statusMessage: 'Choose an email to test.' })
    const last = lastSent.get(user.id) ?? 0
    if (Date.now() - last < 20_000) throw createError({ statusCode: 429, statusMessage: 'Give it a few seconds, then send another test.' })
    lastSent.set(user.id, Date.now())

    const settings = cleanSiteEmails(body.emails ?? site.emails)
    const { brand, address } = await emailBrand(site)
    const sample = sampleEmailContext(site.name, address.replace(/^https?:\/\//, ''))
    const { subject, html, text } = renderCustomerEmail({ ...settings.emails[key], on: true }, settings.look, brand, { ...sample, eventUrl: `${address}${EVENTS_PATH}`, eventsUrl: `${address}${EVENTS_PATH}` })
    const sent = await sendEmail({ to: user.email, subject: `[Test] ${subject}`, text, fromName: site.name, rendered: { html, text } })
    return { ok: true, to: user.email, sent }
})
