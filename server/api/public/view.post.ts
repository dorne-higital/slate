import { gt, sql } from 'drizzle-orm'

/**
 * One page view on slatecms.co.uk, sent by plugins/slate-analytics.client.ts, for exact counts in Admin → Marketing.
 * Stores the page, the referring site, country and device labels: no IP address or full user agent.
 * Open to anyone, so it's bounded: Slate's own host only, browsers only, and at most 5,000 views an hour.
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
    try {
        const db = useDb()
        const [{ n } = { n: 0 }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.marketingViews)
            .where(gt(schema.marketingViews.createdAt, new Date(Date.now() - 3600 * 1000)))
        if (n >= 5000) return null
        await db.insert(schema.marketingViews).values({
            ...view,
            country: country && /^[A-Z]{2}$/.test(country) && country !== 'XX' && country !== 'T1' ? country : null,
            ...agent
        })
    } catch {
        // Table missing (migration not run yet) or the database is busy: skip this one
    }
    return null
})

function safeJson(s: string): unknown {
    try {
        return JSON.parse(s)
    } catch {
        return null
    }
}
