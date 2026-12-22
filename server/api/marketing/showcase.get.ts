/** The demo sites shown as cards on slatecms.co.uk's front page. */
export default defineEventHandler(async (event) => {
    const demos = await showcaseDemos()
    setResponseHeader(event, 'cache-control', 'public, max-age=300, stale-while-revalidate=3600')
    return demos.map(({ siteId: _, ...card }) => card)
})
