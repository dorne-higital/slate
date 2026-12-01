import { and, eq } from 'drizzle-orm'

/** One photo or file a visitor sent with a reply. Only people with access to the site can open it. */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!)
    const reply = await requireReply(site.id, getRouterParam(event, 'replyId')!)
    const fileId = getRouterParam(event, 'fileId') ?? ''
    if (!isUuid(fileId)) throw createError({ statusCode: 404, statusMessage: 'File not found' })
    const row = await useDb().query.formUploads.findFirst({ where: and(eq(schema.formUploads.id, fileId), eq(schema.formUploads.replyId, reply.id), eq(schema.formUploads.siteId, site.id)) })
    if (!row) throw createError({ statusCode: 404, statusMessage: 'File not found' })
    const data = await useMediaStorage().getItemRaw<Uint8Array | ArrayBuffer>(row.key)
    if (!data) throw createError({ statusCode: 404, statusMessage: 'File not found' })
    const download = getQuery(event).download === '1'
    setResponseHeaders(event, {
        'content-type': row.contentType,
        'cache-control': 'private, max-age=3600',
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
        'content-disposition': `${download ? 'attachment' : 'inline'}; filename="${row.filename.replace(/"/g, '')}"`
    })
    return data instanceof Uint8Array ? data : new Uint8Array(data)
})
