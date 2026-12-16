/** Platform admins: hand a site Slate built over to the business it's for (see handOverSite). */
export default defineEventHandler(async (event) => {
    const { user, site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'owner')
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const input = cleanHandOver(await readBody(event).catch(() => null))
    if ('error' in input) throw createError({ statusCode: 400, statusMessage: input.error })
    return handOverSite(site, user, input.value)
})
