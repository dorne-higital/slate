import { inArray } from 'drizzle-orm'

/**
 * Removes sites for good: their client domains in Cloudflare for SaaS, their stored files
 * (media library and form reply files) and the rows (pages, forms, replies, posts, members,
 * menus and domains cascade with the site). Used by the nightly purge and Admin's "Delete for good".
 */
export async function purgeSites(ids: string[]) {
    if (!ids.length) return { hostnames: 0 }
    const db = useDb()
    let hostnames = 0
    const domains = await chunked(ids, part => db.select({ cloudflareId: schema.domains.cloudflareId }).from(schema.domains).where(inArray(schema.domains.siteId, part)))
    for (const d of domains) {
        if (!d.cloudflareId) continue
        try {
            await deleteCustomHostname(d.cloudflareId)
            hostnames++
        } catch (err) {
            // A hostname Cloudflare wouldn't remove is logged rather than blocking the rest
            console.error('[purge] custom hostname not removed', d.cloudflareId, err)
        }
    }
    const storage = useMediaStorage()
    for (const id of ids) {
        const keys = await storage.getKeys(`${id}`).catch(() => [] as string[])
        for (const k of keys) await storage.removeItem(k).catch(() => {})
    }
    for (const part of inChunks(ids)) await db.delete(schema.sites).where(inArray(schema.sites.id, part))
    return { hostnames }
}
