// Client sites only (slatecms.co.uk has its own in slate-analytics.client.ts): Slate's exact page view counts
// for each site's Overview. One beacon per page shown, no cookies; a visit is the first page in this browser tab.
// The server works out the site from the address and ignores sites whose owner switched visitor stats off.
export default defineNuxtPlugin((nuxtApp) => {
    if (isAppHost(location.host, useRuntimeConfig().public.appHost)) return
    nuxtApp.hook('page:finish', () => {
        let visit = false
        try {
            visit = !sessionStorage.getItem('slate-visit')
            sessionStorage.setItem('slate-visit', '1')
        } catch {
            // Storage blocked: every page counts as a view, none as a new visit
        }
        const body = JSON.stringify({ path: location.pathname, visit })
        if (!navigator.sendBeacon?.('/api/public/site-view', new Blob([body], { type: 'application/json' })))
            fetch('/api/public/site-view', { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(() => {})
    })
})
