import { eq } from 'drizzle-orm'

/**
 * Who runs a connected domain's DNS (GoDaddy, 123-reg…), from its public nameservers, so the Domains page can open
 * the right step-by-step guide. Only for domains already connected to this site. Answers { provider: null } when
 * it can't tell, and the page falls back to the general guide.
 */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!)
    const root = normaliseDomain(String(getQuery(event).root ?? ''))
    if (!root) throw createError({ statusCode: 400, statusMessage: 'Add the domain to look up' })
    const rows = await useDb().select({ hostname: schema.domains.hostname }).from(schema.domains).where(eq(schema.domains.siteId, site.id))
    if (!rows.some(r => r.hostname === root || r.hostname === `www.${root}`)) throw createError({ statusCode: 404, statusMessage: 'That domain isn’t connected to this site' })
    // Google's public DNS first, Cloudflare's if that doesn't answer (same JSON format)
    for (const url of ['https://dns.google/resolve', 'https://cloudflare-dns.com/dns-query']) {
        try {
            const res = await $fetch<{ Answer?: { type: number, data: string }[] }>(url, {
                query: { name: root, type: 'NS' },
                headers: { accept: 'application/dns-json' },
                responseType: 'json',
                timeout: 4000
            })
            const nameservers = (res.Answer ?? []).filter(a => a.type === 2).map(a => a.data)
            // Netlify runs DNS on NS1's shared nameservers; only its SOA record names Netlify
            let soa = ''
            if (nameservers.some(n => /nsone\.net\.?$/i.test(n))) {
                const s = await $fetch<{ Answer?: { type: number, data: string }[] }>(url, {
                    query: { name: root, type: 'SOA' },
                    headers: { accept: 'application/dns-json' },
                    responseType: 'json',
                    timeout: 4000
                }).catch(() => null)
                soa = (s?.Answer ?? []).filter(a => a.type === 6).map(a => a.data).join(' ')
            }
            return { provider: providerFromNameservers(nameservers, soa) }
        } catch {
            // Try the next one
        }
    }
    return { provider: null }
})
