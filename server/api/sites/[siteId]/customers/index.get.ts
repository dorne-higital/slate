import { and, asc, eq, isNotNull, sql } from 'drizzle-orm'

/** CMS › Customers: everyone with an account on the site, with their bookings counted. ?format=csv downloads it */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'viewer')
    await requireCustomersIncluded(site)
    const db = useDb()
    const now = ukNow()
    const [list, counts] = await Promise.all([
        db.select().from(schema.customers).where(eq(schema.customers.siteId, site.id)).orderBy(asc(schema.customers.name), asc(schema.customers.email)),
        db.select({
            email: schema.formReplies.email,
            total: sql<number>`count(*) filter (where ${schema.formReplies.eventCancelledAt} is null and not ${schema.formReplies.eventReleased})::int`,
            upcoming: sql<number>`count(*) filter (where ${schema.formReplies.eventCancelledAt} is null and not ${schema.formReplies.eventReleased} and ${schema.formReplies.eventKey} > ${now})::int`,
            next: sql<string | null>`min(${schema.formReplies.eventKey}) filter (where ${schema.formReplies.eventCancelledAt} is null and not ${schema.formReplies.eventReleased} and ${schema.formReplies.eventKey} > ${now})`
        }).from(schema.formReplies)
            .where(and(eq(schema.formReplies.siteId, site.id), isNotNull(schema.formReplies.email), isNotNull(schema.formReplies.eventKey)))
            .groupBy(schema.formReplies.email)
    ])
    const byEmail = new Map(counts.map(c => [c.email!, c]))
    const rows = list.map((c) => {
        const b = byEmail.get(c.email)
        return {
            id: c.id, name: c.name, email: c.email, phone: c.phone,
            bookings: b?.total ?? 0, upcoming: b?.upcoming ?? 0, next: b?.next ?? null,
            joined: c.createdAt.toISOString(), lastSeen: c.lastSeenAt?.toISOString() ?? null
        }
    })
    if (getQuery(event).format === 'csv') {
        const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""').replace(/^([=+\-@])/, '\'$1')}"`
        const lines = [['Name', 'Email', 'Phone', 'Bookings', 'Upcoming', 'Next booking', 'Joined', 'Last signed in'].map(cell).join(',')]
        for (const r of rows) lines.push([r.name, r.email, r.phone, r.bookings, r.upcoming, r.next?.slice(0, 10) ?? '', r.joined.slice(0, 10), r.lastSeen?.slice(0, 10) ?? ''].map(cell).join(','))
        setResponseHeader(event, 'content-type', 'text/csv; charset=utf-8')
        setResponseHeader(event, 'content-disposition', `attachment; filename="${site.slug}-customers.csv"`)
        return lines.join('\r\n')
    }
    const month = new Date()
    month.setUTCDate(1)
    month.setUTCHours(0, 0, 0, 0)
    return {
        on: cleanCustomerSettings(site.customers).on,
        totals: { customers: rows.length, newThisMonth: rows.filter(r => new Date(r.joined) >= month).length, withUpcoming: rows.filter(r => r.upcoming > 0).length },
        rows
    }
})
