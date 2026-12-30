import { and, eq, inArray, max } from 'drizzle-orm'

/**
 * Makes sure the site has each system page (404…), creating any that are missing, published, with sensible content.
 * Optional ones (the Closing section) only when named in `also`.
 */
export async function ensureSystemPages(siteId: string, also: string[] = []) {
    const db = useDb()
    const wanted = SYSTEM_PAGES.filter(p => !p.optional || also.includes(p.path))
    const have = await db.select({ path: schema.pages.path }).from(schema.pages)
        .where(and(eq(schema.pages.siteId, siteId), inArray(schema.pages.path, wanted.map(p => p.path))))
    const missing = wanted.filter(p => !have.some(h => h.path === p.path))
    if (!missing.length) return
    const [{ last } = { last: 0 }] = await db.select({ last: max(schema.pages.position) }).from(schema.pages).where(eq(schema.pages.siteId, siteId))
    const now = new Date()
    const rows = missing.map((p, i) => {
        const blocks = p.blocks()
        return { siteId, kind: 'system' as const, path: p.path, title: p.title, position: (last ?? 0) + 100 + i, status: 'published' as const, blocks, publishedBlocks: blocks, publishedAt: now, noIndex: true }
    })
    for (const part of inChunks(rows, rowsPerInsert(schema.pages))) await db.insert(schema.pages).values(part).onConflictDoNothing()
}

/** The Closing section's live blocks, when the site has it switched on and published */
export async function closingBlocks(site: { id: string, theme: SiteTheme | null }): Promise<Block[]> {
    if (!site.theme?.closing) return []
    const row = await useDb().query.pages.findFirst({
        where: and(eq(schema.pages.siteId, site.id), eq(schema.pages.path, '/_closing'), eq(schema.pages.kind, 'system'), eq(schema.pages.status, 'published')),
        columns: { publishedBlocks: true }
    })
    return row?.publishedBlocks ?? []
}

/** Whether the site has a published Offline page (so taking it offline shows that rather than the plain holding page). */
export async function hasOfflinePage(siteId: string) {
    const row = await useDb().query.pages.findFirst({
        where: and(eq(schema.pages.siteId, siteId), eq(schema.pages.path, '/_offline'), eq(schema.pages.kind, 'system'), eq(schema.pages.status, 'published')),
        columns: { id: true }
    })
    return !!row
}
