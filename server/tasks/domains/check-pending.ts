import { and, eq, gt, isNotNull, isNull } from 'drizzle-orm'

/**
 * Every 10 minutes: re-check domains still waiting on Cloudflare (added in the last 14 days), so they go
 * live without anyone keeping the Domains page open. For domains Slate registered, this also adds
 * Cloudflare's TXT ownership record at name.com (see refreshDomain). It also finishes the owner's default email
 * forwarding on new domains once their Cloudflare zone accepts it (see setUpDefaultForwarding).
 */
export default defineTask({
    meta: { name: 'domains:check-pending', description: 'Re-check domains waiting for DNS or HTTPS' },
    async run() {
        const since = new Date(Date.now() - 14 * 24 * 3600 * 1000)
        const rows = await useDb().select().from(schema.domains).where(and(eq(schema.domains.status, 'pending'), gt(schema.domains.createdAt, since))).limit(50)
        let live = 0
        for (const row of rows) {
            if (await refreshDomain(row).catch(() => 'pending') === 'active') live++
        }
        const waiting = await useDb().select({ id: schema.domainOrders.id }).from(schema.domainOrders)
            .where(and(eq(schema.domainOrders.status, 'active'), isNotNull(schema.domainOrders.cloudflareZoneId), isNull(schema.domainOrders.forwardingSetUpAt), gt(schema.domainOrders.createdAt, since))).limit(20)
        let forwarding = 0
        for (const o of waiting) {
            if (await setUpDefaultForwarding(o.id).catch(() => false)) forwarding++
        }
        return { result: { checked: rows.length, live, forwarding } }
    }
})
