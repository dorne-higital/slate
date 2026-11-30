import { and, eq } from 'drizzle-orm'

const LOGO_MAX = 5 * 1024 * 1024

/**
 * An application from slatecms.co.uk/get-started. Spam: hidden field, Turnstile, email check. Repeats update the open one.
 * JSON, or multipart with the answers as "data" and an optional image "logo" (checked by its bytes; no SVG).
 */
export default defineEventHandler(async (event) => {
    let b: Record<string, unknown> = {}
    let logo: { data: Uint8Array, kind: { ext: string, type: string } } | null = null
    if ((getRequestHeader(event, 'content-type') ?? '').startsWith('multipart/form-data')) {
        if (Number(getRequestHeader(event, 'content-length') ?? 0) > LOGO_MAX + 128 * 1024) throw createError({ statusCode: 413, statusMessage: 'That logo is too big. The limit is 5 MB.', data: { step: 4 } })
        const parts = await readMultipartFormData(event) ?? []
        try {
            b = JSON.parse(parts.find(p => p.name === 'data')?.data.toString() ?? '{}')
        } catch {
            throw createError({ statusCode: 400, statusMessage: 'Something went wrong sending your details. Please try again.' })
        }
        const file = parts.find(p => p.name === 'logo' && p.data?.length)
        if (file) {
            if (file.data.length > LOGO_MAX) throw createError({ statusCode: 413, statusMessage: 'That logo is too big. The limit is 5 MB.', data: { step: 4 } })
            const kind = sniffType(file.data)
            if (!kind || !kind.type.startsWith('image/')) throw createError({ statusCode: 415, statusMessage: 'Logos can be PNG, JPG, WebP, GIF or AVIF images.', data: { step: 4 } })
            logo = { data: file.data, kind }
        }
    } else {
        b = await readBody<Record<string, unknown>>(event) ?? {}
    }
    // Only bots fill in the hidden field
    if (b?.company_url) return { ok: true }
    const r = cleanApplication(b)
    if ('error' in r) throw createError({ statusCode: 400, statusMessage: r.error, data: { step: r.step } })
    if (!await verifyTurnstile(b.turnstile as string | undefined, requestIp(event))) throw createError({ statusCode: 400, statusMessage: TURNSTILE_FAILED, data: { step: 5 } })
    const problem = await checkEmailAddress(r.value.email)
    if (problem) throw createError({ statusCode: 400, statusMessage: problem, data: { step: 1 } })
    const a = r.value
    const db = useDb()
    const [open] = await db.select({ id: schema.applications.id }).from(schema.applications)
        .where(and(eq(schema.applications.email, a.email), eq(schema.applications.status, 'new')))
    const fields: Partial<typeof schema.applications.$inferInsert> & { name: string, business: string, answers: Application } = { name: a.name, business: a.business, answers: a, updatedAt: new Date() }
    if (logo) {
        const key = `applications/${crypto.randomUUID()}.${logo.kind.ext}`
        await useMediaStorage().setItemRaw(key, logo.data)
        fields.logoKey = key
        fields.logoType = logo.kind.type
    }
    if (open) {
        await db.update(schema.applications).set(fields).where(eq(schema.applications.id, open.id))
    } else {
        await db.insert(schema.applications).values({ ...fields, email: a.email, source: cleanSource(b.source) })
        event.waitUntil?.(alertPlatformAdmins(`New application: ${a.business}`, `${a.name} <${a.email}>${a.phone ? `, ${a.phone}` : ''}\n${a.business}, ${a.town}\n\n${a.about}\n\nReview it in Admin → Applications.`).catch(() => {}))
    }
    return { ok: true }
})
