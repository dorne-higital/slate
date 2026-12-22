/**
 * "Closed for maintenance" for Slate's own address (NUXT_PUBLIC_MAINTENANCE=true). Client sites are untouched.
 * - Everyone sees the enquiry home page, the guides, the help centre, privacy and terms; every other page sends them back home, and the API answers 503.
 * - Log in, password reset, applicants' login links (/welcome) and invitations to join a site are open to everyone, so people with accounts can get back in. Signing up stays closed.
 * - Anyone signed in gets the CMS (their sites, account, help); platform admins get everything as normal.
 * - /{NUXT_MAINTENANCE_DOOR} still works: it goes to the log in page.
 * - Webhooks, client sites' public API, media and the files a page needs keep working.
 */
const ALWAYS = /^\/(_nuxt\/|api\/public\/|api\/marketing\/(enquiry|showcase|guides(\/[\w-]+)?)$|api\/help(\/[\w-]+)?$|api\/stripe\/webhook|media\/|og\/|favicon|robots\.txt|indexnow-key\.txt|get-app)/
// The guides, the help centre, privacy and terms: open to everyone, in the landing page's slim layout (middleware/marketing.ts)
const OPEN_PAGES = /^\/(guides(\/[\w-]+)?|help(\/[\w-]+)?|privacy|terms)$/
// Static files from public/ (images, fonts, videos)
const FILE = /\.(png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|mp4|webm|css|js|txt|xml|json|webmanifest)$/i
// Open to everyone: the log in and reset pages and the auth calls behind them (but never sign-up)
const SIGN_IN_PAGES = ['/login', '/forgot-password', '/reset-password', '/welcome']
// /api/welcome: an applicant's login link (one use, 7 days), which sets their password and signs them in
const SIGN_IN_API = /^\/api\/(welcome$|auth\/(sign-in|request-password-reset|reset-password|forget-password|get-session|sign-out))/
const INVITE_PAGE = /^\/invite\/[^/]+$/
const INVITE_API = /^\/api\/invites\/[^/]+$/
// Open to anyone signed in: the CMS, but not the marketing pages or making new accounts
const APP_PAGES = /^\/(sites|account|review|welcome|invite|help)(\/|$)/
const NO_SIGN_UP = /^\/api\/(signup|auth\/sign-up)/

export default defineEventHandler(async (event) => {
    const config = useRuntimeConfig()
    if (!config.public.maintenance) return
    const host = getRequestHost(event, { xForwardedHost: true }) || ''
    if (!isAppHost(host, config.public.appHost)) return

    const path = getRequestURL(event).pathname
    if (path === '/' || ALWAYS.test(path) || (OPEN_PAGES.test(path) && event.method === 'GET') || path.startsWith(config.app.buildAssetsDir)) return
    if (event.method === 'GET' && FILE.test(path) && !path.startsWith('/api/')) return

    // The old private way in still goes to the log in page
    const door = config.maintenanceDoor
    if (door && door.length >= 16 && path === `/${door}`) return sendRedirect(event, '/login', 302)

    if (SIGN_IN_PAGES.includes(path) || SIGN_IN_API.test(path)) return
    // Invitation links for people new to Slate: the invite page, who it's for, and making an account to join.
    // /api/signup itself refuses anything but a valid invitation while the front page is enquiry-led.
    if (INVITE_PAGE.test(path) || INVITE_API.test(path)) return
    if (path === '/signup' && getQuery(event).invite) return
    if (path === '/api/signup' && event.method === 'POST') return
    // The home page asks who's signed in
    if (path === '/api/me' && event.method === 'GET') return

    // Signed-in platform admins see everything; anyone else signed in gets the CMS
    const user = await getSessionUser(event).catch(() => null)
    if (user?.isPlatformAdmin) return
    if (user && (APP_PAGES.test(path) || (path.startsWith('/api/') && !NO_SIGN_UP.test(path)))) return

    if (path.startsWith('/api/')) {
        setResponseStatus(event, 503)
        setResponseHeader(event, 'retry-after', 3600)
        return { error: true, statusCode: 503, statusMessage: 'Slate is closed for maintenance' }
    }
    if (event.method !== 'GET' && event.method !== 'HEAD') {
        setResponseStatus(event, 503)
        return 'Closed for maintenance'
    }
    return sendRedirect(event, '/', 302)
})
