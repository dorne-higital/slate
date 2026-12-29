import { eq } from 'drizzle-orm'

/** Settings › Customer accounts. Turning them on needs Slate's switch in the client's agreement */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'admin')
    const settings = cleanCustomerSettings(await readBody(event).catch(() => null))
    if (settings.on) await requireWithinPlan(site, limits => limits.customerAccounts, 'Customer accounts aren’t part of your plan yet.')
    await useDb().update(schema.sites).set({ customers: settings, updatedAt: new Date() }).where(eq(schema.sites.id, site.id))
    return settings
})
