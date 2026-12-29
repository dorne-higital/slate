/**
 * Old addresses on Slate's own site (never on client sites). slatecms.co.uk is now the enquiry page, guides, help,
 * privacy and terms, so the old pricing, feature, sector and comparison pages send people to the home page.
 */
const GONE = /^\/(pricing|bespoke|about|contact|get-started|features|websites-for|for|compare)(\/|$)/

export default defineEventHandler((event) => {
    const path = event.path.split('?')[0]!
    if (!GONE.test(path)) return
    if (!isAppHost(getRequestHost(event), useRuntimeConfig().public.appHost)) return
    return sendRedirect(event, '/', 301)
})
