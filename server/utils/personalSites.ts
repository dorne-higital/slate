// Sites Dan runs for himself (e.g. his own businesses): never offered for handing over. Kept in platform_settings.
import { eq } from 'drizzle-orm'

const KEY = 'personal_sites'

export async function personalSiteIds(): Promise<string[]> {
    const [row] = await useDb().select().from(schema.platformSettings).where(eq(schema.platformSettings.key, KEY))
    return Array.isArray(row?.value) ? (row.value as unknown[]).filter((v): v is string => typeof v === 'string') : []
}

export async function setPersonalSite(siteId: string, personal: boolean) {
    const ids = new Set(await personalSiteIds())
    if (personal) ids.add(siteId)
    else ids.delete(siteId)
    const value = [...ids]
    await useDb().insert(schema.platformSettings).values({ key: KEY, value })
        .onConflictDoUpdate({ target: schema.platformSettings.key, set: { value, updatedAt: new Date() } })
}
