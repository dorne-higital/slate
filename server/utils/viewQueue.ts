// Page views wait in storage (R2 in production) and go into the database together every 6 hours (tasks/stats/flush-views),
// so a visit doesn't wake the database. Neon bills for every minute it's awake and sleeps after five quiet ones.
import { eq, inArray } from 'drizzle-orm'

const PREFIX = 'viewq'
const id = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

export interface QueuedSiteView { host: string, path: string, visit: boolean, at: number }
export interface QueuedMarketingView { path: string, ref: string | null, visit: boolean, country: string | null, device: string, browser: string, os: string, at: number }

export async function queueSiteView(v: QueuedSiteView) {
    await useStorage('state').setItem(`${PREFIX}:site:${id()}`, v).catch(() => {})
}
export async function queueMarketingView(v: QueuedMarketingView) {
    await useStorage('state').setItem(`${PREFIX}:mkt:${id()}`, v).catch(() => {})
}

/** At most this many an hour are kept, as before: per client site, and for slatecms.co.uk */
const SITE_HOURLY = 2000
const MARKETING_HOURLY = 5000
const BATCH = 5000

/** Keeps at most `max` items per (group, hour) */
export function capPerHour<T extends { at: number }>(items: T[], group: (t: T) => string, max: number): T[] {
    const seen = new Map<string, number>()
    return items.filter((t) => {
        const k = `${group(t)}|${Math.floor(t.at / 3600000)}`
        const n = (seen.get(k) ?? 0) + 1
        seen.set(k, n)
        return n <= max
    })
}

/** Moves waiting views into the database. Doesn't touch the database when nothing is waiting */
export async function flushViews() {
    const store = useStorage('state')
    const keys = (await store.getKeys(PREFIX)).slice(0, BATCH)
    if (!keys.length) return { site: 0, marketing: 0 }
    const items = await Promise.all(keys.map(async k => ({ k, v: await store.getItem(k).catch(() => null) })))
    const site = items.filter(i => i.k.startsWith(`${PREFIX}:site:`) && i.v).map(i => i.v as QueuedSiteView)
    const mkt = items.filter(i => i.k.startsWith(`${PREFIX}:mkt:`) && i.v).map(i => i.v as QueuedMarketingView)
    const db = useDb()
    let siteRows = 0
    if (site.length) {
        // Which site each address belongs to, with stats on and not deleted
        const { sitesDomain } = useRuntimeConfig().public
        const hosts = [...new Set(site.map(v => stripPort(v.host)))]
        const slugs = hosts.map(h => subdomainSlug(h, sitesDomain)).filter((s): s is string => !!s)
        const custom = hosts.filter(h => !subdomainSlug(h, sitesDomain))
        const bySlug = (await Promise.all(inChunks(slugs).map(part => db.select({ id: schema.sites.id, slug: schema.sites.slug, integrations: schema.sites.integrations, deletedAt: schema.sites.deletedAt }).from(schema.sites).where(inArray(schema.sites.slug, part))))).flat()
        const byDomain = (await Promise.all(inChunks(custom).map(part => db.select({ host: schema.domains.hostname, id: schema.sites.id, integrations: schema.sites.integrations, deletedAt: schema.sites.deletedAt }).from(schema.domains).innerJoin(schema.sites, eq(schema.sites.id, schema.domains.siteId)).where(inArray(schema.domains.hostname, part))))).flat()
        const ok = (s: { integrations: unknown, deletedAt: Date | null }) => !s.deletedAt && (s.integrations as SiteIntegrations | null)?.stats !== 'off'
        const siteOf = new Map<string, string>()
        for (const s of bySlug) if (ok(s)) siteOf.set(stripPort(`${s.slug}.${sitesDomain}`), s.id)
        for (const d of byDomain) if (ok(d)) siteOf.set(d.host, d.id)
        const rows = capPerHour(site.map(v => ({ ...v, siteId: siteOf.get(stripPort(v.host)) })).filter(v => v.siteId), v => v.siteId!, SITE_HOURLY)
            .map(v => ({ siteId: v.siteId!, path: v.path, visit: v.visit, createdAt: new Date(v.at) }))
        for (const part of inChunks(rows, rowsPerInsert(schema.siteViews))) await db.insert(schema.siteViews).values(part)
        siteRows = rows.length
    }
    const mktRows = capPerHour(mkt, () => 'all', MARKETING_HOURLY).map(({ at, ...v }) => ({ ...v, createdAt: new Date(at) }))
    for (const part of inChunks(mktRows, rowsPerInsert(schema.marketingViews))) await db.insert(schema.marketingViews).values(part)
    await Promise.all(keys.map(k => store.removeItem(k).catch(() => {})))
    return { site: siteRows, marketing: mktRows.length }
}
