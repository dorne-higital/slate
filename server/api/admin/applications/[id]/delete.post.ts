/**
 * Deletes an application (POST, not DELETE: Cloudflare drops DELETE bodies); with { withAccount: true } also the account and site made from it. Platform admins only.
 * { confirm } must be the business name, typed (case and outer spaces don't matter), so nothing goes by accident.
 */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const app = await findApplication(getRouterParam(event, 'id') ?? '')
    if (!app) throw createError({ statusCode: 404, statusMessage: 'Application not found' })
    const body = await readBody<{ withAccount?: boolean, confirm?: string }>(event).catch(() => ({} as { withAccount?: boolean, confirm?: string }))
    const typed = String(body?.confirm ?? '').trim().toLowerCase()
    if (typed !== app.business.trim().toLowerCase()) throw createError({ statusCode: 400, statusMessage: `Type the business name, ${app.business}, to confirm.` })
    return deleteApplication(app, !!body?.withAccount)
})
