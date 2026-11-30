import { and, eq } from 'drizzle-orm'

/** An application from slatecms.co.uk/get-started. Spam: hidden field, Turnstile, email check. Repeats update the open one. */
export default defineEventHandler(async (event) => {
    const b = await readBody<Record<string, unknown>>(event)
    // Only bots fill in the hidden field
    if (b?.company_url) return { ok: true }
    const r = cleanApplication(b)
    if ('error' in r) throw createError({ statusCode: 400, statusMessage: r.error, data: { step: r.step } })
    if (!await verifyTurnstile(b.turnstile as string | undefined, requestIp(event))) throw createError({ statusCode: 400, statusMessage: TURNSTILE_FAILED, data: { step: 4 } })
    const problem = await checkEmailAddress(r.value.email)
    if (problem) throw createError({ statusCode: 400, statusMessage: problem, data: { step: 1 } })
    const a = r.value
    const db = useDb()
    const [open] = await db.select({ id: schema.applications.id }).from(schema.applications)
        .where(and(eq(schema.applications.email, a.email), eq(schema.applications.status, 'new')))
    const fields = { name: a.name, business: a.business, answers: a, updatedAt: new Date() }
    if (open) {
        await db.update(schema.applications).set(fields).where(eq(schema.applications.id, open.id))
    } else {
        await db.insert(schema.applications).values({ ...fields, email: a.email, source: cleanSource(b.source) })
        event.waitUntil?.(alertPlatformAdmins(`New application: ${a.business}`, `${a.name} <${a.email}>${a.phone ? `, ${a.phone}` : ''}\n${a.business}, ${a.town}\n\n${a.about}\n\nReview it in Admin → Applications.`).catch(() => {}))
    }
    return { ok: true }
})
