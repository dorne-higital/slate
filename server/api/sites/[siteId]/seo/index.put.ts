import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'admin')
    // The privacy policy switch lives here too but is set from Pages, so keep it
    const seo = { ...cleanSiteSeo(await readBody(event)), ...(site.seo?.privacyPolicy ? { privacyPolicy: site.seo.privacyPolicy } : {}) }
    await useDb().update(schema.sites).set({ seo, updatedAt: new Date() }).where(eq(schema.sites.id, site.id))
    return seo
})
