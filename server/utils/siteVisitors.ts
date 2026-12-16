import { sql } from 'drizzle-orm'

/**
 * Visitor stats for slatecms.co.uk itself, from Cloudflare Web Analytics (the beacon in plugins/slate-analytics.client.ts).
 * Each part is its own query, so one Cloudflare hiccup only blanks that part.
 */
interface Group { count: number, sum?: { visits: number }, dimensions?: Record<string, string> }
export interface Row { label: string, views: number, visits: number }

export interface MarketingVisitors {
    available: boolean
    views: number
    visits: number
    perDay: { date: string, views: number, visits: number }[]
    pages: Row[]
    referrers: Row[]
    countries: Row[]
    devices: Row[]
    browsers: Row[]
    systems: Row[]
    /** p75 in milliseconds (CLS unitless); null when Cloudflare has none yet */
    vitals: { lcp: number | null, inp: number | null, fcp: number | null, cls: number | null } | null
}

const EMPTY: MarketingVisitors = { available: false, views: 0, visits: 0, perDay: [], pages: [], referrers: [], countries: [], devices: [], browsers: [], systems: [], vitals: null }

export async function marketingVisitors(days: number): Promise<MarketingVisitors> {
    const config = useRuntimeConfig()
    const token = config.cloudflareDomainsToken
    if (!token || !config.cfAnalyticsSiteTag || !config.public.cfBeaconToken) return EMPTY
    const account = await cloudflareAccountId().catch(() => null)
    if (!account) return EMPTY
    const app = stripPort(config.public.appHost)
    const until = new Date()
    const since = new Date(until.getTime() - days * 86400000)
    const base = { siteTag: config.cfAnalyticsSiteTag, requestHost_in: [app, `www.${app}`], datetime_geq: since.toISOString(), datetime_leq: until.toISOString() }
    // The dashboard and admin aren't marketing pages
    const filter = { ...base, AND: ['/sites%', '/admin%', '/account%', '/invite%'].map(p => ({ requestPath_notlike: p })) }

    async function run(dataset: string, fields: string, extra = '', f: object = filter): Promise<Group[] | null> {
        const query = `query ($account: String!, $filter: ${dataset === 'rumWebVitalsEventsAdaptiveGroups' ? 'AccountRumWebVitalsEventsAdaptiveGroupsFilter_InputObject' : 'AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject'}) {
            viewer { accounts(filter: { accountTag: $account }) { g: ${dataset}(filter: $filter${extra}) { ${fields} } } }
        }`
        const res = await $fetch<{ data?: { viewer: { accounts: { g: Group[] }[] } } }>('https://api.cloudflare.com/client/v4/graphql', {
            method: 'POST',
            headers: { authorization: `Bearer ${token}` },
            body: { query, variables: { account, filter: f } }
        }).catch(() => null)
        return res?.data?.viewer.accounts[0]?.g ?? null
    }
    const by = (dim: string, limit: number) => run('rumPageloadEventsAdaptiveGroups', `count sum { visits } dimensions { ${dim} }`, `, limit: ${limit}, orderBy: [count_DESC]`)
    const rows = (g: Group[] | null, dim: string): Row[] => (g ?? []).map(x => ({ label: x.dimensions?.[dim] || '(none)', views: x.count, visits: x.sum?.visits ?? 0 }))

    const [total, daysG, pages, refs, countries, devices, browsers, systems, vitals] = await Promise.all([
        run('rumPageloadEventsAdaptiveGroups', 'count sum { visits }', ', limit: 1'),
        run('rumPageloadEventsAdaptiveGroups', 'count sum { visits } dimensions { date }', `, limit: ${days + 1}, orderBy: [date_ASC]`),
        by('requestPath', 30),
        by('refererHost', 25),
        by('countryName', 20),
        by('deviceType', 6),
        by('userAgentBrowser', 10),
        by('userAgentOS', 10),
        run('rumWebVitalsEventsAdaptiveGroups', 'quantiles { largestContentfulPaintP75 interactionToNextPaintP75 firstContentfulPaintP75 cumulativeLayoutShiftP75 }', ', limit: 1')
    ])
    if (!total) return EMPTY

    const byDay = new Map((daysG ?? []).map(d => [d.dimensions!.date!, d]))
    const perDay = Array.from({ length: days }, (_, i) => {
        const date = new Date(since.getTime() + (i + 1) * 86400000).toISOString().slice(0, 10)
        const d = byDay.get(date)
        return { date, views: d?.count ?? 0, visits: d?.sum?.visits ?? 0 }
    })
    // Cloudflare reports timings in microseconds
    const q = (vitals?.[0] as unknown as { quantiles?: Record<string, number | null> } | undefined)?.quantiles
    const ms = (v: number | null | undefined) => v == null ? null : Math.round(v > 60000 ? v / 1000 : v)
    return {
        available: true,
        views: total[0]?.count ?? 0,
        visits: total[0]?.sum?.visits ?? 0,
        perDay,
        pages: rows(pages, 'requestPath'),
        referrers: rows(refs, 'refererHost').filter(r => r.label !== app && r.label !== `www.${app}`),
        countries: rows(countries, 'countryName'),
        devices: rows(devices, 'deviceType'),
        browsers: rows(browsers, 'userAgentBrowser'),
        systems: rows(systems, 'userAgentOS'),
        vitals: q ? { lcp: ms(q.largestContentfulPaintP75), inp: ms(q.interactionToNextPaintP75), fcp: ms(q.firstContentfulPaintP75), cls: q.cumulativeLayoutShiftP75 ?? null } : null
    }
}

/**
 * Exact visitor stats for slatecms.co.uk from Slate's own page view counts (marketing_views, sent by
 * plugins/slate-analytics.client.ts). Same shape as marketingVisitors, without page speed (that stays from Cloudflare).
 * Null when nothing has been counted yet, or the table doesn't exist yet: the caller falls back to Cloudflare.
 */
export async function ownMarketingVisitors(days: number): Promise<(MarketingVisitors & { since: string }) | null> {
    const db = useDb()
    const since = new Date(Date.now() - days * 86400000)
    type Agg = { label: string | null, views: number, visits: number }
    const q = (dim: string, limit: number) => db.execute<Agg>(sql.raw(`
        select ${dim} as label, count(*)::int as views, count(*) filter (where visit)::int as visits
        from marketing_views where created_at > '${since.toISOString()}' and ${dim} is not null
        group by 1 order by views desc limit ${limit}`)).then(r => r.rows)
    try {
        const first = await db.execute<{ first: string | null }>(sql`select min(created_at) as first from marketing_views`).then(r => r.rows[0]?.first)
        if (!first) return null
        const [total, daily, pages, refs, countries, devices, browsers, systems] = await Promise.all([
            db.execute<{ views: number, visits: number }>(sql`select count(*)::int as views, count(*) filter (where visit)::int as visits from marketing_views where created_at > ${since.toISOString()}`).then(r => r.rows[0]),
            db.execute<{ date: string, views: number, visits: number }>(sql`
                select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as date, count(*)::int as views, count(*) filter (where visit)::int as visits
                from marketing_views where created_at > ${since.toISOString()} group by 1`).then(r => r.rows),
            q('path', 30), q('ref', 25), q('country', 20), q('device', 6), q('browser', 10), q('os', 10)
        ])
        const byDay = new Map(daily.map(d => [d.date, d]))
        const perDay = Array.from({ length: days }, (_, i) => {
            const date = new Date(Date.now() - (days - 1 - i) * 86400000).toISOString().slice(0, 10)
            const d = byDay.get(date)
            return { date, views: d?.views ?? 0, visits: d?.visits ?? 0 }
        })
        const names = new Intl.DisplayNames(['en'], { type: 'region' })
        const rows = (r: Agg[], label = (s: string) => s): Row[] => r.map(x => ({ label: label(x.label!), views: x.views, visits: x.visits }))
        return {
            available: true,
            since: new Date(first).toISOString(),
            views: total?.views ?? 0,
            visits: total?.visits ?? 0,
            perDay,
            pages: rows(pages),
            // Visits, not views: the referring site is only recorded on a visit's first page
            referrers: rows(refs).map(r => ({ ...r, views: r.visits })),
            countries: rows(countries, c => names.of(c) ?? c),
            devices: rows(devices),
            browsers: rows(browsers),
            systems: rows(systems),
            vitals: null
        }
    } catch {
        return null
    }
}
