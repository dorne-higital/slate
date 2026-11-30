import { eq } from 'drizzle-orm'

/** Decline (or reopen) an application, and keep a private note. Platform admins only. */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const app = await findApplication(getRouterParam(event, 'id') ?? '')
    if (!app) throw createError({ statusCode: 404, statusMessage: 'Application not found' })
    const b = await readBody<{ status?: string, adminNote?: string }>(event)
    const set: Partial<typeof schema.applications.$inferInsert> = { updatedAt: new Date() }
    if (b.status === 'declined' || b.status === 'new') {
        if (app.userId) throw createError({ statusCode: 409, statusMessage: 'This application already has an account, so it can’t be declined.' })
        set.status = b.status
        set.decidedAt = b.status === 'declined' ? new Date() : null
    }
    if (typeof b.adminNote === 'string') set.adminNote = b.adminNote.trim().slice(0, 2000) || null
    await useDb().update(schema.applications).set(set).where(eq(schema.applications.id, app.id))
    return { ok: true }
})
