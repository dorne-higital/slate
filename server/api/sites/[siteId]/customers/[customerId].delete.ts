import { eq } from 'drizzle-orm'

/** Remove account: they're signed out and their account goes. Their bookings and form replies stay */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    await requireCustomersIncluded(site)
    const customer = await requireSiteCustomer(site.id, getRouterParam(event, 'customerId')!)
    await useDb().delete(schema.customers).where(eq(schema.customers.id, customer.id))
    return { ok: true }
})
