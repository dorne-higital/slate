// Slate's Worker entry: Nitro's own cloudflare_module entry (nitropack/dist/presets/cloudflare/runtime/cloudflare-module.mjs),
// with one change. Build files (/_app/…) are answered by Cloudflare's assets, which add the year-long "immutable" cache
// header from _headers even to a 404. A file can be missing for a moment while a deploy spreads, and browsers would then
// keep that 404 for a year, breaking the page for them. So a missing build file is answered "not found, don't keep this".
// Also: client-site pages and pictures are kept in Cloudflare's cache, so most visits don't wake the database
// (Neon bills for every minute it's awake). Rules in server/utils/edgeCacheRules.ts; a save in the CMS clears them.
import '#nitro-internal-pollyfills'
import { useNitroApp, useRuntimeConfig, useStorage } from 'nitropack/runtime'
// @ts-expect-error Nitro's virtual module, only there at build time
import { isPublicAssetURL } from '#nitro-internal-virtual/public-assets'
import { createHandler } from 'nitropack/presets/cloudflare/runtime/_module-handler'
import { edgeCachedFetch } from '../utils/edgeCacheFetch'
import { EDGE_VERSION_KEY } from '../utils/edgeCache'

useNitroApp()

interface Ctx { waitUntil: (p: Promise<unknown>) => void }

// The pages version, read at most every few seconds per Worker
let version: { at: number, v: string } | null = null
async function pagesVersion() {
    if (version && Date.now() - version.at < 5000) return version.v
    const v = String(await useStorage('state').getItem(EDGE_VERSION_KEY).catch(() => '') ?? '')
    version = { at: Date.now(), v }
    return v
}

const handler = createHandler({
    async fetch(...args: any[]) {
        const [request, env, , url] = args as [Request, { ASSETS?: { fetch: (r: Request) => Promise<Response> } }, unknown, URL]
        if (env.ASSETS && isPublicAssetURL(url.pathname)) {
            const res = await env.ASSETS.fetch(request)
            if (res.status !== 404) return res
            return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store', 'content-type': 'text/plain; charset=utf-8' } })
        }
    }
})

export default {
    ...handler,
    async fetch(request: Request, env: unknown, ctx: Ctx) {
        ;(globalThis as { __env__?: unknown }).__env__ = env
        const config = useRuntimeConfig()
        return edgeCachedFetch(request, () => handler.fetch(request, env, ctx) as Promise<Response>, {
            cache: (globalThis as { caches?: { default?: Cache } }).caches?.default,
            appHost: config.public.appHost,
            buildId: String((config.app as { buildId?: string }).buildId ?? ''),
            version: pagesVersion,
            waitUntil: p => ctx.waitUntil(p)
        })
    }
}
