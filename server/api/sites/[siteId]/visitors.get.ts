import { sql } from 'drizzle-orm'

/**
 * The last 30 days of visits for the Overview page, from Slate's own exact counts (site_views).
 * A site with no counted views yet shows zeros "since" the day counting could start for it, never Cloudflare's
 * sampled numbers: those come in steps of 10 and are by address, so a rebuilt site showed the old one's visits.
 * { available: false } when the owner switched stats off.
 */
// Slate started counting client sites' own views on this day (a9aa36e)
const COUNTING_FROM = '2026-12-17T00:00:00.000Z'

export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!)
    if (site.integrations?.stats === 'off') return { available: false }
    const own = await ownVisitors(site.id).catch(() => null)
    if (own) return own
    const created = new Date(site.createdAt).toISOString()
    return {
        available: true,
        since: created > COUNTING_FROM ? created : COUNTING_FROM,
        visits: 0,
        pageViews: 0,
        days: lastDays(new Map()),
        pages: []
    }
})

function lastDays(byDay: Map<string, number>) {
    return Array.from({ length: 30 }, (_, i) => {
        const date = new Date(Date.now() - (29 - i) * 86400000).toISOString().slice(0, 10)
        return { date, visits: byDay.get(date) ?? 0 }
    })
}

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
        days: lastDays(byDay),
        pages
    }
}
