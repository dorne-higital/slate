/** How many founding customer places are left, for the pricing and home pages. */
export default defineEventHandler(async (event) => {
    setHeader(event, 'cache-control', 'public, max-age=300')
    return { total: FOUNDING.places, left: await foundingPlacesLeft() }
})
