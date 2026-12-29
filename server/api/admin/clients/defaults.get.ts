/** Where new clients and trials start, until Slate sets what a client gets. */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    return { included: await getDefaultIncluded() }
})
