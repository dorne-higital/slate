import { eq, sql } from 'drizzle-orm'

/**
 * The last 30 days of visits for the Overview page. Slate's own exact counts (site_views) once the site has any;
 * before that, Cloudflare Web Analytics, which samples visits so its numbers come in rounded steps.
 * { available: false } when there are no stats yet, or the owner switched them off.
 */
interface Group { count: number, sum?: { visits: number }, dimensions?: { date?: string, requestPath?: string } }

export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!)
    if (site.integrations?.stats === 'off') return { available: false }
    const own = await ownVisitors(site.id).catch(() => null)
    if (own) return own
    const config = useRuntimeConfig()
    const token = config.cloudflareDomainsToken
    if (!token || !config.cfAnalyticsSiteTag || !config.public.cfBeaconToken) return { available: false }

    const domains = await useDb().select({ hostname: schema.domains.hostname }).from(schema.domains).where(eq(schema.domains.siteId, site.id))
    const hosts = [`${site.slug}.${config.public.sitesDomain}`, ...domains.map(d => d.hostname)]
    const until = new Date()
    const since = new Date(until.getTime() - 30 * 86400000)
    const filter = { siteTag: config.cfAnalyticsSiteTag, requestHost_in: hosts, datetime_geq: since.toISOString(), datetime_leq: until.toISOString() }
    const query = `query ($account: String!, $filter: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject) {
        viewer { accounts(filter: { accountTag: $account }) {
            total: rumPageloadEventsAdaptiveGroups(limit: 1, filter: $filter) { count sum { visits } }
            days: rumPageloadEventsAdaptiveGroups(limit: 31, filter: $filter, orderBy: [date_ASC]) { count sum { visits } dimensions { date } }
            pages: rumPageloadEventsAdaptiveGroups(limit: 5, filter: $filter, orderBy: [count_DESC]) { count dimensions { requestPath } }
        } }
    }`
    const account = await cloudflareAccountId().catch(() => null)
    if (!account) return { available: false }
    const res = await $fetch<{ data?: { viewer: { accounts: { total: Group[], days: Group[], pages: Group[] }[] } }, errors?: unknown }>('https://api.cloudflare.com/client/v4/graphql', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}` },
        body: { query, variables: { account, filter } }
    }).catch(() => null)
    const a = res?.data?.viewer.accounts[0]
    if (!a) return { available: false }

    // Every day in the window, including quiet ones
    const byDay = new Map(a.days.map(d => [d.dimensions!.date!, d.sum?.visits ?? 0]))
    const days = Array.from({ length: 30 }, (_, i) => {
        const date = new Date(since.getTime() + (i + 1) * 86400000).toISOString().slice(0, 10)
        return { date, visits: byDay.get(date) ?? 0 }
    })
    return {
        available: true,
        visits: a.total[0]?.sum?.visits ?? 0,
        pageViews: a.total[0]?.count ?? 0,
        days,
        pages: a.pages.map(p => ({ path: p.dimensions!.requestPath!, views: p.count }))
    }
})

/** Exact counts from Slate's own beacon (plugins/site-views.client.ts), or null before the site's first counted view */
async function ownVisitors(siteId: string) {
    const db = useDb()
    // Views older than 13 months are cleared out here
    await db.execute(sql`delete from site_views where site_id = ${siteId} and created_at < now() - interval '13 months'`).catch(() => {})
    const first = await db.execute<{ first: string | null }>(sql`select min(created_at) as first from site_views where site_id = ${siteId}`).then(r => r.rows[0]?.first)
    if (!first) return null
    const since = new Date(Date.now() - 30 * 86400000).toISOString()
    const [total, daily, pages] = await Promise.all([
        db.execute<{ views: number, visits: number }>(sql`
            select count(*)::int as views, count(*) filter (where visit)::int as visits
            from site_views where site_id = ${siteId} and created_at > ${since}`).then(r => r.rows[0]),
        db.execute<{ date: string, visits: number }>(sql`
            select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as date, count(*) filter (where visit)::int as visits
            from site_views where site_id = ${siteId} and created_at > ${since} group by 1`).then(r => r.rows),
        db.execute<{ path: string, views: number }>(sql`
            select path, count(*)::int as views from site_views where site_id = ${siteId} and created_at > ${since}
            group by 1 order by views desc, path limit 5`).then(r => r.rows)
    ])
    const byDay = new Map(daily.map(d => [d.date, d.visits]))
    return {
        available: true,
        // When counting started, so the Overview can say "Since 18 Dec" until there's a full 30 days
        since: new Date(first).toISOString(),
        visits: total?.visits ?? 0,
        pageViews: total?.views ?? 0,
        days: Array.from({ length: 30 }, (_, i) => {
            const date = new Date(Date.now() - (29 - i) * 86400000).toISOString().slice(0, 10)
            return { date, visits: byDay.get(date) ?? 0 }
        }),
        pages
    }
}
