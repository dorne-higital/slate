import { and, desc, eq, inArray, like, or, sql } from 'drizzle-orm'

/** The published version of one page on the site this request's Host belongs to. */
export default defineEventHandler(async (event) => {
    const site = await resolveTenant(event)
    if (!site) throw createError({ statusCode: 404, statusMessage: 'Site not found' })

    const rawPath = String(getQuery(event).path ?? '/')
    const path = rawPath === '/' ? '/' : `/${rawPath.replace(/^\/+|\/+$/g, '')}`

    const offlinePage = site.offline
        ? await useDb().query.pages.findFirst({ where: and(eq(schema.pages.siteId, site.id), eq(schema.pages.path, '/_offline'), eq(schema.pages.kind, 'system'), eq(schema.pages.status, 'published')) })
        : undefined
    const [found, shell] = await Promise.all([
        offlinePage ?? (isSystemPath(path) ? undefined : useDb().query.pages.findFirst({
            where: and(eq(schema.pages.siteId, site.id), eq(schema.pages.path, path), eq(schema.pages.status, 'published'))
        })),
        publicShell(site)
    ])
    // Nothing at this address: an old address the owner redirected…
    if (!found) {
        const redirect = await findRedirect(event, site.id, rawPath === '/' ? '/' : path)
        // Sent as a "not found" carrying where to go, so the page data keeps one shape
        if (redirect) throw createError({ statusCode: 404, statusMessage: 'Moved', data: { redirect } })
    }
    // …customer accounts' own pages (app/pages/_site/account), when the site has them: just the header and footer…
    if (!found && !offlinePage && /^\/account(\/|$)/.test(path) && shell.site.customers) {
        setResponseHeader(event, 'cache-control', 'private, no-store')
        return {
            ...shell, notFound: false, offline: false, posts: [], projects: [], events: [] as EventCard[], foodMenus: [], portfolio: [], forms: {} as Record<string, FormDefinition>,
            page: { title: 'Your account', path, seoTitle: null, seoDescription: null, shareImage: null, noIndex: true, kind: 'page' as const, project: null, event: null as EventPageInfo | null, blocks: [] as Block[] },
            closing: [] as Block[]
        }
    }
    // …the privacy policy Slate writes, when the site has no page of its own at /privacy…
    if (!found && path === PRIVACY_PATH && !offlinePage && autoPrivacy(site)) {
        const blocks = await privacyPolicyBlocks(site)
        setResponseHeader(event, 'cache-control', 'public, max-age=30, stale-while-revalidate=300')
        return {
            ...shell, notFound: false, offline: false, posts: [], projects: [], events: [] as EventCard[], foodMenus: [], portfolio: [], forms: {} as Record<string, FormDefinition>,
            page: { title: PRIVACY_TITLE, path: PRIVACY_PATH, seoTitle: PRIVACY_TITLE, seoDescription: `How ${site.name} uses the personal information collected through this website.`, shareImage: null, noIndex: false, kind: 'page' as const, project: null, event: null as EventPageInfo | null, blocks },
            closing: [] as Block[]
        }
    }
    // …or else the site's own "Page not found" page, if it's published
    const page = found ?? await useDb().query.pages.findFirst({
        where: and(eq(schema.pages.siteId, site.id), eq(schema.pages.path, '/_404'), eq(schema.pages.kind, 'system'), eq(schema.pages.status, 'published'))
    })
    if (!page) throw createError({ statusCode: 404, statusMessage: 'Page not found' })
    const notFound = !found
    const offline = !!offlinePage

    const blocks = page.publishedBlocks ?? []
    // Layout › Closing section: above the footer on ordinary pages and projects, but not on system pages or
    // pages that already hold a form (like Contact)
    const closing = page.kind !== 'system' && !blocks.some(b => b.type === 'form') ? await closingBlocks(site) : []
    // The forms this page's Form blocks use
    const all = [...blocks, ...closing]
    const formIds = [...new Set(all.filter(b => b.type === 'form').map(b => String(b.props.formId ?? '')).filter(isUuid))]
    const formRows = formIds.length
        ? await useDb().select().from(schema.forms).where(and(eq(schema.forms.siteId, site.id), inArray(schema.forms.id, formIds)))
        : []

    // Latest posts blocks need the newest posts
    const postsWanted = Math.max(0, ...all.filter(b => b.type === 'latestPosts').map(b => Math.min(12, Number.parseInt(String(b.props.count ?? '3')) || 3)))
    const posts = postsWanted ? await livePosts(site.id, { limit: postsWanted }) : []
    // Projects blocks need the project cards
    // …and so do project pages with "More like this" or the strip header (its category chip takes the category's tint)
    const theme = (site.theme ?? {}) as SiteTheme
    const projectPage = page.kind === 'project' && (theme.projectMore || theme.projectHeader === 'strip')
    const projects = all.some(b => b.type === 'projects') || projectPage ? await liveProjectCards(site.id) : []
    // Event blocks need every date still to come of the published events; an event page needs its own dates and places
    const events = all.some(b => EVENT_BLOCKS.includes(b.type)) ? await liveEventCards(site.id) : []
    const eventInfo = page.kind === 'event' ? await eventPageInfo(site.id, page) : null
    // Menu blocks need the site's food and drink menus
    const foodMenus = all.some(b => b.type === 'foodMenu') ? await liveFoodMenus(site.id) : []
    // Portfolio blocks need the starred and categorised pictures
    // Portfolio blocks, and hero slideshows, need the starred and categorised pictures
    const portfolio = all.some(b => b.type === 'portfolio' || (b.type === 'hero' && (b.props as { slides?: string })?.slides)) ? await portfolioLibrary(site.id) : []

    setResponseHeader(event, 'cache-control', 'public, max-age=30, stale-while-revalidate=300')
    return {
        ...shell,
        notFound: notFound && !offline,
        offline,
        posts,
        projects,
        events,
        foodMenus,
        portfolio,
        forms: Object.fromEntries(formRows.map(f => [f.id, toFormDefinition(f)])) as Record<string, FormDefinition>,
        page: {
            title: page.title,
            path: page.path,
            seoTitle: page.seoTitle,
            seoDescription: page.seoDescription,
            shareImage: page.shareImage,
            noIndex: page.noIndex || notFound || offline,
            kind: page.kind,
            project: page.kind === 'project' ? { ...cleanProjectMeta({}), ...(page.project ?? {}) } : null,
            event: eventInfo,
            blocks
        },
        closing
    }
})

/** Pictures that are starred or in a category, newest first: everything a Portfolio block can choose from */
async function portfolioLibrary(siteId: string): Promise<PortfolioImage[]> {
    const rows = await useDb().select().from(schema.media)
        .where(and(eq(schema.media.siteId, siteId), like(schema.media.contentType, 'image/%'), or(eq(schema.media.favourite, true), sql`json_array_length(${schema.media.categories}) > 0`)))
        .orderBy(desc(schema.media.createdAt))
        .limit(500)
    return rows.map((m) => {
        const { id, url, alt, width, height, favourite, categories } = toMediaItem(m)
        return { id, url, alt, width, height, favourite, categories }
    })
}
