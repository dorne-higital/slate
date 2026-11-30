/** The logo an applicant uploaded. Platform admins only. */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const app = await findApplication(getRouterParam(event, 'id') ?? '')
    if (!app?.logoKey) throw createError({ statusCode: 404, statusMessage: 'No logo' })
    const data = await useMediaStorage().getItemRaw(app.logoKey)
    if (!data) throw createError({ statusCode: 404, statusMessage: 'No logo' })
    setResponseHeaders(event, { 'content-type': app.logoType ?? 'application/octet-stream', 'cache-control': 'private, max-age=300', 'x-content-type-options': 'nosniff' })
    return data
})
