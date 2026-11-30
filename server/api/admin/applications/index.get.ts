import { desc } from 'drizzle-orm'

/** Every application, newest first. Platform admins only; anyone else gets a 404. */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const rows = await useDb().select().from(schema.applications).orderBy(desc(schema.applications.createdAt)).limit(500)
    return rows.map(({ loginTokenHash, loginTokenExpires, logoKey, logoType, ...a }) => ({
        ...a,
        source: sourceLabel(a.source),
        landing: a.source?.landing ?? null,
        hasLogo: !!logoKey,
        linkLive: !!loginTokenHash && !!loginTokenExpires && loginTokenExpires.getTime() > Date.now()
    }))
})
