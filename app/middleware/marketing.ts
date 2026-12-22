// While Slate is "coming soon", the marketing pages are only for platform admins to preview.
// Everyone else gets the coming-soon home page, plus help, privacy and terms shown on their own
// (no menus linking to pages that aren't out yet).
const OPEN = (path: string) => ['/privacy', '/terms', '/help'].includes(path) || path.startsWith('/help/')
// While the front page is enquiry-led, these are open to everyone and keep its slim top bar and footer
const SLIM = (path: string) => ['/guides', '/help', '/privacy', '/terms'].includes(path) || path.startsWith('/guides/') || path.startsWith('/help/')

export default defineNuxtRouteMiddleware(async (to) => {
    const { comingSoon, maintenance } = useRuntimeConfig().public
    if (maintenance && SLIM(to.path)) {
        setPageLayout('slim')
        return
    }
    if (!comingSoon || to.path === '/') return
    const { me, ensure } = useMe()
    await ensure()
    const admin = !!me.value?.isPlatformAdmin
    if (OPEN(to.path)) {
        if (!admin) setPageLayout('default')
        return
    }
    if (!admin) return navigateTo('/', { redirectCode: 302 })
})
