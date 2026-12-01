/** A visitor attaching one photo or file to a form on a client site (multipart field "file"). Sent with the reply later. */
export default defineEventHandler(async (event) => {
    const site = await resolveTenant(event)
    if (!site) throw createError({ statusCode: 404, statusMessage: 'Site not found' })
    const form = await requireForm(site.id, getRouterParam(event, 'formId')!)
    const length = Number(getRequestHeader(event, 'content-length') ?? 0)
    if (length > FORM_FILES.maxBytes + 64 * 1024) throw createError({ statusCode: 413, statusMessage: 'That file is too big. The limit is 10 MB.' })
    const parts = await readMultipartFormData(event)
    const file = parts?.find(p => p.name === 'file' && p.data?.length)
    if (!file) throw createError({ statusCode: 400, statusMessage: 'Choose a file to attach.' })
    const ip = getRequestHeader(event, 'cf-connecting-ip') || getRequestIP(event, { xForwardedFor: true }) || 'unknown'
    return storeFormUpload(site, form, file, await senderHash(ip))
})
