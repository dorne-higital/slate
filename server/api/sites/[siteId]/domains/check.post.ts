import { eq } from 'drizzle-orm'

/** "Check again": refreshes every domain on the site from Cloudflare. */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!)
    const rows = await useDb().select().from(schema.domains).where(eq(schema.domains.siteId, site.id))
    const results = await Promise.all(rows.map(async r => [r.hostname, (await refreshDomain(r)).stage] as const))
    return await loadSiteDomains(site, new Map(results))
})
