// The Worker's cache step (used by server/entry/cloudflare.ts), kept apart so it can be tested without Cloudflare.
import { edgeCacheable, edgeCacheKey, edgeCacheKind, MEDIA_TTL_SECONDS, PAGE_TTL_SECONDS } from './edgeCacheRules'

export interface EdgeCacheDeps {
    cache: Pick<Cache, 'match' | 'put'> | undefined
    appHost: string
    buildId: string
    /** The saved-changes version (read from storage) */
    version: () => Promise<string>
    waitUntil: (p: Promise<unknown>) => void
}

export async function edgeCachedFetch(request: Request, next: () => Promise<Response>, d: EdgeCacheDeps): Promise<Response> {
    const url = new URL(request.url)
    const kind = d.cache ? edgeCacheKind({ method: request.method, url, cookie: request.headers.get('cookie') ?? '', appHost: d.appHost }) : null
    if (!d.cache || !kind) return next()
    const key = new Request(edgeCacheKey(url, kind, kind === 'page' ? await d.version() : '', d.buildId), { method: 'GET' })
    const hit = await d.cache.match(key).catch(() => undefined)
    if (hit) {
        // The copy is kept for up to an hour here, but browsers get the page's own caching rules back
        const out = new Response(hit.body, hit)
        const cc = out.headers.get('x-slate-cc')
        out.headers.delete('x-slate-cc')
        if (cc) out.headers.set('cache-control', cc)
        else out.headers.delete('cache-control')
        out.headers.set('x-slate-cache', 'hit')
        return out
    }
    const res = await next()
    if (!edgeCacheable(res)) return res
    const copy = new Response(res.clone().body, res)
    const cc = res.headers.get('cache-control')
    if (cc) copy.headers.set('x-slate-cc', cc)
    copy.headers.set('cache-control', `public, max-age=${kind === 'media' ? MEDIA_TTL_SECONDS : PAGE_TTL_SECONDS}`)
    d.waitUntil(d.cache.put(key, copy).catch(() => {}))
    const out = new Response(res.body, res)
    out.headers.set('x-slate-cache', 'miss')
    return out
}
