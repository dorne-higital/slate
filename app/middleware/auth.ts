// Routing convenience only; the server checks access on every request.
export default defineNuxtRouteMiddleware(async (to) => {
    const { ensure, refresh } = useMe()
    let me = await ensure()
    if (!me) return navigateTo({ path: '/login', query: { next: to.fullPath } })
    // The site list is loaded once per visit, so a site made since (by someone else, or a script) isn't in it yet:
    // load it again once, so the CMS can show its name
    const siteId = typeof to.params.siteId === 'string' ? to.params.siteId : ''
    if (siteId && !me.sites.some(s => s.id === siteId)) me = await refresh()
    if (!me) return navigateTo({ path: '/login', query: { next: to.fullPath } })
})
