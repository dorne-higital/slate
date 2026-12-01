/** Makes the applicant's account and site (no emails sent), ready for Dan to build. Platform admins only. */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const app = await findApplication(getRouterParam(event, 'id') ?? '')
    if (!app) throw createError({ statusCode: 404, statusMessage: 'Application not found' })
    if (app.status === 'declined') throw createError({ statusCode: 409, statusMessage: 'Reopen this application first.' })
    const b = await readBody<{ hiddenSections?: unknown }>(event).catch(() => null)
    return createAccountFromApplication(app, b?.hiddenSections)
})
