import { eq } from 'drizzle-orm'

/** Sign out everywhere: ends their sign-in on every device */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    await requireCustomersIncluded(site)
    const customer = await requireSiteCustomer(site.id, getRouterParam(event, 'customerId')!)
    await useDb().delete(schema.customerSessions).where(eq(schema.customerSessions.customerId, customer.id))
    return { ok: true }
})
