import { STARTER_PHOTOS, starterPhotoFilename, starterPhotoKey } from '#shared/utils/starterPhotos'
import type { TemplateKey } from '#shared/utils/siteTemplates'

/**
 * Copies a template's starting photos (shared/utils/starterPhotos.ts, kept in media storage under starter/…) into a
 * new site's media library, so they behave like the owner's own uploads: listed in Media, described, deletable.
 * Photos missing from storage (a fresh local setup) are skipped, and the pages simply leave those pictures out.
 */
export type StarterPhotoMap = Partial<Record<string, { url: string, alt: string }>>

export async function copyStarterPhotos(siteId: string, template: TemplateKey, userId: string): Promise<StarterPhotoMap> {
    const storage = useMediaStorage()
    const copied = await Promise.all(STARTER_PHOTOS.filter(p => p.template === template).map(async (p) => {
        const data = await storage.getItemRaw<Uint8Array | ArrayBuffer>(starterPhotoKey(p)).catch(() => null)
        if (!data) return null
        const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)
        const id = crypto.randomUUID()
        const key = `${siteId}/${id}.jpg`
        await storage.setItemRaw(key, bytes)
        return { p, row: { id, siteId, key, filename: starterPhotoFilename(p), contentType: 'image/jpeg', size: bytes.length, width: p.width, height: p.height, alt: p.alt, favourite: p.name.startsWith('work'), uploadedBy: userId } }
    }))
    const done = copied.filter(c => c !== null)
    for (const part of inChunks(done.map(c => c.row), rowsPerInsert(schema.media))) await useDb().insert(schema.media).values(part)
    return Object.fromEntries(done.map(c => [c.p.name, { url: mediaUrl(c.row.key), alt: c.p.alt }]))
}
