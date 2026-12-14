/** A client site's app-ads.txt (Settings › SEO), for ad networks checking the owner's apps. 404 when it has none. */
export default defineEventHandler(async (event) => {
    const site = await resolveTenant(event)
    const text = site?.seo?.appAdsTxt
    if (!text) throw createError({ statusCode: 404, statusMessage: 'No app-ads.txt' })
    setResponseHeaders(event, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' })
    return `${text}\n`
})
