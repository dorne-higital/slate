import { and, eq, gt, sql } from 'drizzle-orm'

/**
 * One page view on a client site, sent by SiteTracking.vue, for exact visitor counts on the site's Overview.
 * The site comes from the Host. Stores the page and whether it started a visit: nothing about the person.
 * Open to anyone, so it's bounded: browsers only, sites with stats on, at most 2,000 views an hour per site.
 * Never fails loudly (a beacon can't do anything with an error).
 */
export default defineEventHandler(async (event) => {
    setResponseStatus(event, 204)
    const site = await resolveTenant(event).catch(() => null)
    if (!site || site.integrations?.stats === 'off') return null
    if (!describeAgent(getHeader(event, 'user-agent') ?? '')) return null
    const body = await readBody(event).catch(() => null)
    const view = cleanSiteView(typeof body === 'string' ? safeJson(body) : body)
    if (!view) return null
    try {
        const db = useDb()
        const [{ n } = { n: 0 }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.siteViews)
            .where(and(eq(schema.siteViews.siteId, site.id), gt(schema.siteViews.createdAt, new Date(Date.now() - 3600 * 1000))))
        if (n >= 2000) return null
        await db.insert(schema.siteViews).values({ siteId: site.id, ...view })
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
