/**
 * One page view on slatecms.co.uk, sent by plugins/slate-analytics.client.ts, for exact counts in Admin → Marketing.
 * Stores the page, the referring site, country and device labels: no IP address or full user agent.
 * Open to anyone, so it's bounded: Slate's own host only, browsers only, and at most 5,000 views an hour (applied when
 * the waiting views are saved, hourly: see server/utils/viewQueue.ts).
 * Never fails loudly (a beacon can't do anything with an error, and the table may not exist yet on live).
 */
export default defineEventHandler(async (event) => {
    setResponseStatus(event, 204)
    const config = useRuntimeConfig()
    if (!isAppHost(getRequestHost(event), config.public.appHost)) return null
    const agent = describeAgent(getHeader(event, 'user-agent') ?? '')
    if (!agent) return null
    const body = await readBody(event).catch(() => null)
    const view = cleanView(typeof body === 'string' ? safeJson(body) : body, config.public.appHost)
    if (!view) return null
    const country = getHeader(event, 'cf-ipcountry')
    // Waits in storage and reaches the database within the hour (server/utils/viewQueue.ts); the hourly limit is applied then
    await queueMarketingView({
        ...view,
        country: country && /^[A-Z]{2}$/.test(country) && country !== 'XX' && country !== 'T1' ? country : null,
        ...agent,
        at: Date.now()
    })
    return null
})

function safeJson(s: string): unknown {
    try {
        return JSON.parse(s)
    } catch {
        return null
    }
}
