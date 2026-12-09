/**
 * "Closed for maintenance" for Slate's own address (NUXT_PUBLIC_MAINTENANCE=true). Client sites are untouched.
 * - Everyone sees the closed home page; every other page sends them back to it, and the API answers 503.
 * - Platform admins who are signed in get everything as normal.
 * - The way in: /{NUXT_MAINTENANCE_DOOR} sets a cookie that opens the log in and password reset pages, and nothing else.
 *   Signing up stays closed.
 * - Webhooks, client sites' public API, media and the files a page needs keep working.
 */
const ALWAYS = /^\/(_nuxt\/|api\/public\/|api\/stripe\/webhook|media\/|og\/|favicon|robots\.txt|indexnow-key\.txt|get-app)/
// Static files from public/ (images, fonts, videos)
const FILE = /\.(png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|mp4|webm|css|js|txt|xml|json|webmanifest)$/i
// What the door opens: the log in and reset pages and the auth calls behind them (but never sign-up)
const DOOR_PAGES = ['/login', '/forgot-password', '/reset-password']
const DOOR_API = /^\/api\/auth\/(sign-in|request-password-reset|reset-password|forget-password|get-session|sign-out)/
const COOKIE = 'slate_door'

async function hash(v: string) {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`slate-door:${v}`))
    return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export default defineEventHandler(async (event) => {
    const config = useRuntimeConfig()
    if (!config.public.maintenance) return
    const host = getRequestHost(event, { xForwardedHost: true }) || ''
    if (!isAppHost(host, config.public.appHost)) return

    const path = getRequestURL(event).pathname
    if (path === '/' || ALWAYS.test(path) || path.startsWith(config.app.buildAssetsDir)) return
    if (event.method === 'GET' && FILE.test(path) && !path.startsWith('/api/')) return

    // The secret way in: remember it for 30 days and go to the log in page
    const door = config.maintenanceDoor
    if (door && door.length >= 16 && path === `/${door}`) {
        setCookie(event, COOKIE, await hash(door), { httpOnly: true, secure: !import.meta.dev, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 })
        return sendRedirect(event, '/login', 302)
    }

    // Signed-in platform admins see everything
    const user = await getSessionUser(event).catch(() => null)
    if (user?.isPlatformAdmin) return

    const hasDoor = !!door && door.length >= 16 && getCookie(event, COOKIE) === await hash(door)
    if (hasDoor && (DOOR_PAGES.includes(path) || DOOR_API.test(path))) return
    // The closed home page asks who's signed in
    if (path === '/api/me' && event.method === 'GET') return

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
