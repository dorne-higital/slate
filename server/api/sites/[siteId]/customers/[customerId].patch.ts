import { eq } from 'drizzle-orm'

/** The site's private notes about a customer */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    await requireCustomersIncluded(site)
    const customer = await requireSiteCustomer(site.id, getRouterParam(event, 'customerId')!)
    const body = await readBody<{ notes?: unknown }>(event).catch(() => null)
    const notes = typeof body?.notes === 'string' ? body.notes.replace(/\r\n?/g, '\n').trim().slice(0, 5000) : ''
    await useDb().update(schema.customers).set({ notes: notes || null }).where(eq(schema.customers.id, customer.id))
    return { notes }
})
