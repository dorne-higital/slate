import { and, eq } from 'drizzle-orm'

/**
 * The site's privacy policy, for the Pages screen: 'own' (a page of theirs at /privacy), 'auto' (Slate writes it)
 * or 'off' (switched off, and no page of their own).
 */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'viewer')
    const own = await useDb().query.pages.findFirst({ where: and(eq(schema.pages.siteId, site.id), eq(schema.pages.path, PRIVACY_PATH)), columns: { id: true } })
    return {
        mode: own ? 'own' : autoPrivacy(site) ? 'auto' : 'off',
        pageId: own?.id ?? null,
        url: `https://${await liveAddress(site)}${PRIVACY_PATH}`
    } as { mode: 'own' | 'auto' | 'off', pageId: string | null, url: string }
})
