import { and, eq, gt, inArray, isNull, lt, sql } from 'drizzle-orm'

type UploadRow = typeof schema.formUploads.$inferSelect

/** Where a visitor's file is kept: under the site, but outside the media library, so /media/ never serves it */
export const formUploadKey = (siteId: string, id: string, ext: string) => `${siteId}/replies/${id}.${ext}`

/** A reply's file as the inbox sees it; `url` needs the person to have access to the site */
export function toReplyFile(u: UploadRow) {
    return { id: u.id, name: u.filename, type: u.contentType, size: u.size, url: `/api/sites/${u.siteId}/replies/${u.replyId}/files/${u.id}` }
}

/** The files attached to these replies, by reply id */
export async function filesForReplies(replyIds: string[]) {
    const out = new Map<string, ReturnType<typeof toReplyFile>[]>()
    if (!replyIds.length) return out
    const rows = (await chunked(replyIds, part => useDb().select().from(schema.formUploads).where(inArray(schema.formUploads.replyId, part)))).sort((a, b) => +a.createdAt - +b.createdAt)
    for (const r of rows) out.set(r.replyId!, [...(out.get(r.replyId!) ?? []), toReplyFile(r)])
    return out
}

/**
 * Keeps one file a visitor chose on a form with a files question. Limits: the form's own size and type rules,
 * and 20 files an hour from one sender, so nobody can fill the storage.
 */
export async function storeFormUpload(site: { id: string }, form: typeof schema.forms.$inferSelect, file: { data: Buffer, filename?: string }, hash: string) {
    if (!form.fields.some(f => f.kind === 'files')) throw createError({ statusCode: 400, statusMessage: 'This form doesn’t take files.' })
    if (file.data.length > FORM_FILES.maxBytes) throw createError({ statusCode: 413, statusMessage: 'That file is too big. The limit is 10 MB.' })
    const kind = sniffType(file.data)
    if (!kind || !FORM_FILES.types.includes(kind.type)) throw createError({ statusCode: 415, statusMessage: 'Please choose a photo (JPG, PNG, WebP, GIF or AVIF) or a PDF.' })

    const db = useDb()
    const [recent] = await db.select({ n: sql<number>`count(*)` }).from(schema.formUploads)
        .where(and(eq(schema.formUploads.senderHash, hash), gt(schema.formUploads.createdAt, new Date(Date.now() - 3600 * 1000))))
    if ((recent?.n ?? 0) >= 20) throw createError({ statusCode: 429, statusMessage: 'You’ve sent a lot of files already. Please wait a little and try again.' })

    const id = crypto.randomUUID()
    const key = formUploadKey(site.id, id, kind.ext)
    const filename = (file.filename ?? `file.${kind.ext}`).replace(/[^\w.\- ()]/g, '').slice(0, 120) || `file.${kind.ext}`
    await useMediaStorage().setItemRaw(key, file.data)
    await db.insert(schema.formUploads).values({ id, siteId: site.id, formId: form.id, key, filename, contentType: kind.type, size: file.data.length, senderHash: hash })
    return { id, name: filename, type: kind.type, size: file.data.length }
}

/** Attaches the visitor's own uploads to their reply. Files uploaded by someone else, or already used, are ignored. */
export async function claimFormUploads(formId: string, hash: string, ids: string[], replyId: string) {
    if (!ids.length) return []
    return useDb().update(schema.formUploads).set({ replyId })
        .where(and(eq(schema.formUploads.formId, formId), eq(schema.formUploads.senderHash, hash), isNull(schema.formUploads.replyId), inArray(schema.formUploads.id, ids)))
        .returning()
}

/** Removes stored files (the rows go with their reply, form or site, or are deleted by the caller) */
export async function removeUploadFiles(rows: { key: string }[]) {
    const storage = useMediaStorage()
    for (const r of rows) await storage.removeItem(r.key).catch(() => {})
}

/** Before a reply or form is deleted: its files, which the database alone can't remove */
export async function removeFilesWhere(where: ReturnType<typeof eq>) {
    const rows = await useDb().select({ key: schema.formUploads.key }).from(schema.formUploads).where(where)
    await removeUploadFiles(rows)
}

/** Daily: files chosen on a form that was never sent */
export async function purgeUnclaimedUploads() {
    const rows = await useDb().delete(schema.formUploads)
        .where(and(isNull(schema.formUploads.replyId), lt(schema.formUploads.createdAt, new Date(Date.now() - 24 * 3600 * 1000))))
        .returning({ key: schema.formUploads.key })
    await removeUploadFiles(rows)
    return rows.length
}
