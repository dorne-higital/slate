import { and, asc, eq } from 'drizzle-orm'

/**
 * Gives a newly made site a showcase demo's design: the demo's theme (keeping the new site's own logo) and, on every
 * page, the demo's layout choices and section options for the same kinds of block (see shared/utils/demoDesign.ts):
 * the home page from the demo's home page, other pages from the demo's other pages.
 * A header over the page is kept only if every page then opens with a photo or banner.
 */
export async function applyDemoDesign(demoSiteId: string, siteId: string) {
    const db = useDb()
    const [demo] = await db.select({ theme: schema.sites.theme }).from(schema.sites).where(eq(schema.sites.id, demoSiteId))
    const [site] = await db.select({ theme: schema.sites.theme }).from(schema.sites).where(eq(schema.sites.id, siteId))
    if (!demo || !site) return false
    const onlyPages = (id: string) => db.select({ id: schema.pages.id, path: schema.pages.path, blocks: schema.pages.blocks, publishedBlocks: schema.pages.publishedBlocks })
        .from(schema.pages).where(and(eq(schema.pages.siteId, id), eq(schema.pages.kind, 'page'))).orderBy(asc(schema.pages.position))
    const [demoPages, pages] = await Promise.all([onlyPages(demoSiteId), onlyPages(siteId)])
    // The home page takes its styles from the demo's home page first; other pages from the demo's other pages first
    // (so an inner page's plain header doesn't become the demo's big home page photo)
    const live = (p: { publishedBlocks: Block[] | null, blocks: Block[] }) => p.publishedBlocks ?? p.blocks
    const demoHome = demoPages.filter(p => p.path === '/').map(live)
    const demoInner = demoPages.filter(p => p.path !== '/').map(live)
    const styled = pages.map((p) => {
        const from = p.path === '/' ? [...demoHome, ...demoInner] : [...demoInner, ...demoHome]
        return { id: p.id, blocks: styleLikeDemo(p.blocks, from), published: p.publishedBlocks ? styleLikeDemo(p.publishedBlocks, from) : null }
    })
    const own = (site.theme ?? {}) as SiteTheme
    const theme: SiteTheme = { ...demoTheme((demo.theme ?? {}) as SiteTheme), ...(own.logo ? { logo: own.logo } : {}) }
    if (theme.headerMode === 'overlay' && !styled.every(p => opensWithPhoto(p.published ?? p.blocks))) theme.headerMode = 'normal'

    const now = new Date()
    await db.batch([
        db.update(schema.sites).set({ theme: cleanTheme(theme), updatedAt: now }).where(eq(schema.sites.id, siteId)),
        ...styled.map(p => db.update(schema.pages).set({ blocks: p.blocks, ...(p.published ? { publishedBlocks: p.published } : {}), updatedAt: now }).where(eq(schema.pages.id, p.id)))
    ] as unknown as Parameters<typeof db.batch>[0])
    return true
}
