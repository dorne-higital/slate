// Which client-site requests Cloudflare may answer from a stored copy (server/entry/cloudflare.ts), so a visit doesn't
// wake the database. Pure, so it can be tested. Any change saved in the CMS clears every copy (bumpSiteCache).

/** How long a stored page lasts at most: trial pauses and scheduled posts happen with time, not with a save */
export const PAGE_TTL_SECONDS = 3600
/** Uploaded files never change (their keys are never reused); a day still lets a deleted file disappear */
export const MEDIA_TTL_SECONDS = 86400

export type EdgeKind = 'page' | 'media'

/** Whether this request may come from (and go into) the cache, and as what. Null: always ask the Worker */
export function edgeCacheKind(req: { method: string, url: URL, cookie: string, appHost: string }): EdgeKind | null {
    if (req.method !== 'GET') return null
    const host = req.url.hostname
    if (!host || host === 'localhost' || host.endsWith('.localhost')) return null
    const path = req.url.pathname
    // Signed-in people (owners checking their site, Slate's own CMS) always get it fresh
    const signedIn = /(^|;\s*)(__Secure-)?better-auth\.session_token=/.test(req.cookie)
    if (host === req.appHost || host === `www.${req.appHost}`) {
        // Slate's own address: only the public pages people read signed out (the landing page, guides, help, legal)
        if (signedIn) return null
        if (/^\/(guides(\/[\w-]+)?|help(\/[\w-]+)?|privacy|terms)?$/.test(path)) return 'page'
        return /^\/api\/(marketing\/(showcase|enquiry|guides(\/[\w-]+)?)|help(\/[\w-]+)?)$/.test(path) ? 'page' : null
    }
    if (/^\/media\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|gif|webp|avif|pdf)$/.test(path)) return 'media'
    if (signedIn) return null
    // Customer accounts: their pages and the page data behind them are always fresh
    if (/^\/account(\/|$)/.test(path) || (path === '/api/public/page' && /^\/account(\/|$)/.test(req.url.searchParams.get('path') ?? ''))) return null
    if (path.startsWith('/api/')) return /^\/api\/public\/(page|blog(\/[\w-]+)?)$/.test(path) ? 'page' : null
    if (path.startsWith('/_nuxt/') || path.startsWith('/_app/') || path.startsWith('/__')) return null
    return 'page'
}

/** Whether a response is worth keeping: finished pages, redirects and "not found", with nothing personal in them */
export function edgeCacheable(res: { status: number, headers: Headers }) {
    if (![200, 301, 308, 404].includes(res.status)) return false
    if (res.headers.has('set-cookie')) return false
    const cc = res.headers.get('cache-control') ?? ''
    if (/no-store|private/.test(cc)) return false
    if (res.status !== 200) return true
    const type = res.headers.get('content-type') ?? ''
    return /^(text\/(html|plain|xml)|application\/(json|xml|pdf)|image\/)/.test(type)
}

/** The stored copy's address: the request's, plus for pages the saved-changes version (a save clears them all) and
 *  the build (a deploy clears them, since old pages point at script files the new build doesn't have) */
export function edgeCacheKey(url: URL, kind: EdgeKind, version: string, build: string) {
    const u = new URL(url.toString())
    u.hash = ''
    if (kind === 'page') u.searchParams.set('__slate_v', `${build || 'dev'}.${version || '0'}`)
    return u.toString()
}

/** Requests after which stored pages may be out of date: any successful change through the API, except visitors'
 *  own (form replies, visit counts, sign-ins), which never change what a page shows */
export function changesSites(method: string, path: string, status: number) {
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS' || status >= 400) return false
    if (!path.startsWith('/api/')) return false
    return !/^\/api\/(public|marketing|auth|client-error)(\/|$)/.test(path)
}
