/** Emails the applicant a one-use link to choose a password (and returns it, to send another way). Platform admins only. */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const app = await findApplication(getRouterParam(event, 'id') ?? '')
    if (!app) throw createError({ statusCode: 404, statusMessage: 'Application not found' })
    return sendApplicationLoginLink(app, getRequestURL(event).origin)
})
