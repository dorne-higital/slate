// After any change saved through the API (pages, theme, menus, settings, billing, domains, admin), stored copies of
// client-site pages are cleared, so visitors see it straight away. See server/utils/edgeCacheRules.ts.
export default defineNitroPlugin((nitro) => {
    nitro.hooks.hook('afterResponse', async (event) => {
        const status = getResponseStatus(event)
        if (!changesSites(event.method, event.path.split('?')[0] ?? '', status)) return
        const ctx = (event.context.cloudflare as { context?: { waitUntil?: (p: Promise<unknown>) => void } } | undefined)?.context
        const job = bumpSiteCache()
        if (ctx?.waitUntil) ctx.waitUntil(job)
        else await job
    })
})
