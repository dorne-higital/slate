/** Changes where new clients and trials start. Clients with their own agreement keep it. */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    const { included } = await readBody<{ included?: unknown }>(event)
    const value = cleanIncluded(included, await getDefaultIncluded())
    await setDefaultIncluded(value)
    return { included: value }
})
