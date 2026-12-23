/** Platform admins: mark a site as your own (no Hand over), or undo that. */
export default defineEventHandler(async (event) => {
    const { user, site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'owner')
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const body = await readBody(event).catch(() => null) as { personal?: unknown } | null
    await setPersonalSite(site.id, body?.personal !== false)
    return { personal: body?.personal !== false }
})
