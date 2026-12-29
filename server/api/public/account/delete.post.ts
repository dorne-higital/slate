import { and, eq } from 'drizzle-orm'

/** Delete my account: the account and its sign-ins go. Bookings stay with the site, as form replies do */
export default defineEventHandler(async (event) => {
    const site = await requireCustomerSite(event)
    requireSameOriginHost(event)
    const customer = await requireCustomer(event, site)
    await useDb().delete(schema.customers).where(and(eq(schema.customers.id, customer.id), eq(schema.customers.siteId, site.id)))
    clearCustomerCookies(event)
    return { ok: true }
})
