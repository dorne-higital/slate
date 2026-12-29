/** Admin › Clients: every live site, its agreement, status, use and what's included, with totals. Platform admins only. */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    const rows = await clientRows()
    // One payer can have several sites: count money and people once each
    const seen = new Set<string>()
    let monthlyPence = 0
    for (const r of rows) {
        const key = r.client?.email
        if (!key || seen.has(key) || r.status !== 'paying' && r.status !== 'cancelling') continue
        seen.add(key)
        if (r.agreed && !r.agreed.free) monthlyPence += r.agreed.interval === 'year' ? Math.round(r.agreed.amount / 12) : r.agreed.amount
    }
    const count = (s: ClientStatus[]) => rows.filter(r => s.includes(r.status)).length
    return {
        totals: {
            paying: seen.size,
            monthlyPence,
            trial: count(['trial', 'waiting']),
            free: count(['free']),
            needsYou: count(['waiting', 'paused', 'cancelling']) + rows.filter(r => r.status !== 'slate' && r.pages.used >= r.pages.limit).length
        },
        rows
    }
})
