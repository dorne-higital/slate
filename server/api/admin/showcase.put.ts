/** Platform admins: the demo sites on slatecms.co.uk's front page, in order ({ list: ShowcaseEntry[] }). */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const body = await readBody<{ list?: unknown } | null>(event).catch(() => null)
    return { list: await saveShowcase(body?.list) }
})
