// slatecms.co.uk only (client sites have their own stats in SiteTracking.vue):
//  1. Slate's own page view counts (exact, cookie-free), shown in Admin → Marketing: one beacon per page shown
//  2. Cloudflare Web Analytics, now only for the page speed scores there
//  3. Remembers where this browser first came from (search, social, a campaign link), sent with a sign-up
// Not on the dashboard or admin, and never for platform admins (the admin pages set "slate-no-track").
const PRIVATE = /^\/(sites|admin|account|invite)(\/|$)/

export default defineNuxtPlugin((nuxtApp) => {
    const config = useRuntimeConfig().public
    if (!isAppHost(location.host, config.appHost)) return
    const route = useRoute()
    let skip = false
    try {
        skip = localStorage.getItem('slate-no-track') === '1'
        if (!skip && !localStorage.getItem('slate-source')) {
            const params = new URLSearchParams(location.search)
            const ref = document.referrer ? new URL(document.referrer).hostname : ''
            const utm = [params.get('utm_source'), params.get('utm_campaign')].filter(Boolean).join(' / ')
            localStorage.setItem('slate-source', JSON.stringify({
                ref: ref && !isAppHost(ref, config.appHost) ? ref : undefined,
                landing: location.pathname,
                utm: utm || undefined,
                at: new Date().toISOString()
            }))
        }
    } catch {
        // Storage blocked: no source, stats still work
    }
    if (skip) return
    // A visit is the first page in this tab; the referring site goes with that page only
    nuxtApp.hook('page:finish', () => {
        const path = location.pathname
        if (PRIVATE.test(path)) return
        let visit = false
        try {
            visit = !sessionStorage.getItem('slate-visit')
            sessionStorage.setItem('slate-visit', '1')
        } catch {
            // Storage blocked: every page counts as a view, none as a new visit
        }
        const ref = visit && document.referrer ? new URL(document.referrer).hostname : ''
        const body = JSON.stringify({ path, ref: ref && !isAppHost(ref, config.appHost) ? ref : undefined, visit })
        if (!navigator.sendBeacon?.('/api/public/view', new Blob([body], { type: 'application/json' })))
            fetch('/api/public/view', { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(() => {})
    })
    if (PRIVATE.test(route.path) || !config.cfBeaconToken) return
    const s = document.createElement('script')
    s.defer = true
    s.src = 'https://static.cloudflareinsights.com/beacon.min.js'
    s.dataset.cfBeacon = JSON.stringify({ token: config.cfBeaconToken, spa: true })
    document.head.appendChild(s)
})
