import { and, eq, inArray, like, ne, sql } from 'drizzle-orm'

/**
 * Change where project pages live (/work → /case-studies). Every project moves, each old address redirects to its new
 * one, and redirects that pointed at an old address point at the new one, so saved links and Google keep working.
 */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'admin')
    const b = await readBody<{ base?: unknown }>(event)
    const base = cleanProjectsBase(b?.base)
    if (!base) throw createError({ statusCode: 400, statusMessage: 'Use letters, numbers and dashes, like case-studies. It can’t be blog.' })
    if (base === site.projectsPath) return { projectsPath: base }

    const db = useDb()
    const newBase = projectsBaseOf(base)
    // An ordinary page already living under the new address would clash with the projects
    const clash = await db.query.pages.findFirst({
        where: and(eq(schema.pages.siteId, site.id), ne(schema.pages.kind, 'project'), like(schema.pages.path, `${newBase}/%`)),
        columns: { path: true }
    })
    if (clash) throw createError({ statusCode: 409, statusMessage: `Your page at ${clash.path} already uses that address. Choose another, or move that page first.` })

    const projects = await db.select({ id: schema.pages.id, path: schema.pages.path, status: schema.pages.status })
        .from(schema.pages).where(and(eq(schema.pages.siteId, site.id), eq(schema.pages.kind, 'project')))
    const moves = projects.map(p => ({ ...p, to: `${newBase}/${projectSlugOf(p.path)}` }))
    const live = moves.filter(m => m.status === 'published')

    const ops: any[] = [
        db.update(schema.sites).set({ projectsPath: base, updatedAt: new Date() }).where(eq(schema.sites.id, site.id)),
        ...moves.map(m => db.update(schema.pages).set({ path: m.to }).where(eq(schema.pages.id, m.id)))
    ]
    if (moves.length) {
        // A redirect sitting at a new address would never be used (a page wins), so it goes
        ops.push(db.delete(schema.redirects).where(and(eq(schema.redirects.siteId, site.id), inArray(schema.redirects.fromPath, moves.map(m => redirectKey(m.to))))))
        // Redirects that sent people to an old project address now go straight to the new one
        for (const m of moves) ops.push(db.update(schema.redirects).set({ toUrl: m.to }).where(and(eq(schema.redirects.siteId, site.id), eq(schema.redirects.toUrl, m.path))))
    }
    // Old addresses of published projects send visitors on
    for (const m of live) {
        ops.push(db.insert(schema.redirects).values({ siteId: site.id, fromPath: redirectKey(m.path), toUrl: m.to })
            .onConflictDoUpdate({ target: [schema.redirects.siteId, schema.redirects.fromPath], set: { toUrl: sql`excluded.to_url` } }))
    }
    await db.batch(ops as [any, ...any[]])
    return { projectsPath: base, moved: moves.length, redirected: live.length }
})
