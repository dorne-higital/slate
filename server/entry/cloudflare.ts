// Slate's Worker entry: Nitro's own cloudflare_module entry (nitropack/dist/presets/cloudflare/runtime/cloudflare-module.mjs),
// with one change. Build files (/_app/…) are answered by Cloudflare's assets, which add the year-long "immutable" cache
// header from _headers even to a 404. A file can be missing for a moment while a deploy spreads, and browsers would then
// keep that 404 for a year, breaking the page for them. So a missing build file is answered "not found, don't keep this".
import '#nitro-internal-pollyfills'
import { useNitroApp } from 'nitropack/runtime'
// @ts-expect-error Nitro's virtual module, only there at build time
import { isPublicAssetURL } from '#nitro-internal-virtual/public-assets'
import { createHandler } from 'nitropack/presets/cloudflare/runtime/_module-handler'

useNitroApp()

export default createHandler({
    async fetch(...args: any[]) {
        const [request, env, , url] = args as [Request, { ASSETS?: { fetch: (r: Request) => Promise<Response> } }, unknown, URL]
        if (env.ASSETS && isPublicAssetURL(url.pathname)) {
            const res = await env.ASSETS.fetch(request)
            if (res.status !== 404) return res
            return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store', 'content-type': 'text/plain; charset=utf-8' } })
        }
    }
})
