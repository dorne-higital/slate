/**
 * A request for a build file (/_nuxt/…) only reaches the Worker when Cloudflare's assets didn't have it, usually for a
 * moment while a deploy spreads. Nuxt gives /_nuxt/** a year-long "immutable" cache header, which browsers would also
 * keep for this 404, leaving the page broken for them until the file names change. Say "don't keep this" instead.
 */
export default defineEventHandler((event) => {
    if (import.meta.dev || !event.path.startsWith('/_nuxt/')) return
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
})
