import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    const reply = await requireReply(site.id, getRouterParam(event, 'replyId')!)
    // Its photos and files first: the database removes their rows, but not the stored files
    await removeFilesWhere(eq(schema.formUploads.replyId, reply.id))
    await useDb().delete(schema.formReplies).where(eq(schema.formReplies.id, reply.id))
    return { ok: true }
})
