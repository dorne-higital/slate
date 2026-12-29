import { and, eq, gt, isNull, sql } from 'drizzle-orm'

/** CMS › one customer: their details, every booking and how many other forms they've sent */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'viewer')
    await requireCustomersIncluded(site)
    const customer = await requireSiteCustomer(site.id, getRouterParam(event, 'customerId')!)
    const [bookings, [other]] = await Promise.all([
        customerBookings(site.id, customer.email),
        useDb().select({ n: sql<number>`count(*)::int`, formId: sql<string | null>`(array_agg(${schema.formReplies.formId}))[1]` }).from(schema.formReplies)
            .where(and(eq(schema.formReplies.siteId, site.id), eq(schema.formReplies.email, customer.email), isNull(schema.formReplies.eventKey)))
    ])
    // Their sessions, so "Sign out everywhere" can say whether they're signed in anywhere
    const [live] = await useDb().select({ n: sql<number>`count(*)::int` }).from(schema.customerSessions)
        .where(and(eq(schema.customerSessions.customerId, customer.id), gt(schema.customerSessions.expiresAt, new Date())))
    return {
        id: customer.id, name: customer.name, email: customer.email, phone: customer.phone, notes: customer.notes ?? '',
        joined: customer.createdAt.toISOString(), lastSeen: customer.lastSeenAt?.toISOString() ?? null,
        signedIn: (live?.n ?? 0) > 0,
        bookings: [...bookings].reverse(),
        formReplies: { count: other?.n ?? 0, formId: other?.formId ?? null }
    }
})
