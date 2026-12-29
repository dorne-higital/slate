import { and, eq, gt, sql } from 'drizzle-orm'
import type { H3Event } from 'h3'

export interface FormSubmission {
    answers?: Record<string, unknown>, website?: string, startedAt?: number, page?: string
    /** On an event page: the date asked for ("YYYY-MM-DDTHH:MM") and how many places */
    event?: { key?: unknown, places?: unknown }
}

/**
 * Takes one visitor's form reply: drops bots, checks the answers, limits repeats, stores it and
 * sends the notifications. Used by client sites' forms and by slatecms.co.uk/contact.
 * Spam protection: a hidden "website" field bots fill in, a minimum time on the page,
 * and at most 5 replies per sender per form every 10 minutes.
 */
export async function acceptFormReply(event: H3Event, site: typeof schema.sites.$inferSelect, form: typeof schema.forms.$inferSelect, body: FormSubmission) {
    const thanks = { ok: true, message: form.successMessage }

    // Bots: pretend it worked so they don't retry, but keep nothing
    if (body.website) return thanks
    if (typeof body.startedAt === 'number' && Date.now() - body.startedAt < 2000) return thanks

    const result = validateSubmission(form, body.answers ?? {})
    if (!result.ok) throw createError({ statusCode: 400, statusMessage: result.message, data: { fieldId: result.fieldId } })

    const ip = getRequestHeader(event, 'cf-connecting-ip') || getRequestIP(event, { xForwardedFor: true }) || 'unknown'
    const hash = await senderHash(ip)
    const db = useDb()
    const [recent] = await db
        .select({ n: sql<number>`count(*)::int` })
        .from(schema.formReplies)
        .where(and(eq(schema.formReplies.formId, form.id), eq(schema.formReplies.senderHash, hash), gt(schema.formReplies.createdAt, new Date(Date.now() - 10 * 60 * 1000))))
    if ((recent?.n ?? 0) >= 5) {
        throw createError({ statusCode: 429, statusMessage: 'You’ve sent this form a few times already. Please wait a few minutes and try again.' })
    }

    const page = typeof body.page === 'string' && body.page.startsWith('/') ? body.page.slice(0, 300) : null
    const booking = page ? await eventBooking(site.id, page, body.event) : null
    const data = booking ? { ...booking.data, ...result.data } : result.data
    // The sender's email, so a customer account finds its bookings (shared/utils/customers.ts)
    const firstEmail = form.fields.find(f => f.kind === 'email')
    const email = firstEmail ? normaliseEmail(data[firstEmail.label]) || null : null
    const [reply] = await db.insert(schema.formReplies).values({
        siteId: site.id, formId: form.id, data, pagePath: page, senderHash: hash, email,
        ...(booking ? { eventPageId: booking.pageId, eventKey: booking.key, eventPlaces: booking.places } : {})
    }).returning({ id: schema.formReplies.id })
    // Photos and files they chose while filling it in
    const files = await claimFormUploads(form.id, hash, result.files, reply!.id)
    notifyFormReply(event, site, form, data, page, reply!.id, files)
    // Event enquiries: the "request received" email to the person (Emails › Event: request received)
    if (booking) {
        const emailField = form.fields.find(f => f.kind === 'email')
        const to = emailField ? String(data[emailField.label] ?? '').trim() : ''
        void sendCustomerEmail(event, site, 'eventReceived', to, { name: senderName(form.fields, data), event: booking.data.Event ?? 'the event', date: booking.data.Date ?? '', places: booking.places, eventPath: page! })
    }
    return thanks
}

/**
 * A reply sent from an event page: checks the date is still to come and has room, and gives the answers
 * to put first (Event, Date, Places). Null when the page isn't a published event, or the event has no dates left.
 */
async function eventBooking(siteId: string, path: string, asked: FormSubmission['event']) {
    const page = await useDb().query.pages.findFirst({
        where: and(eq(schema.pages.siteId, siteId), eq(schema.pages.path, path), eq(schema.pages.kind, 'event'), eq(schema.pages.status, 'published')),
        columns: { id: true, title: true, event: true }
    })
    if (!page) return null
    const info = await eventPageInfo(siteId, page)
    if (!info.upcoming.length) return null
    const key = typeof asked?.key === 'string' ? asked.key : ''
    const chosen = info.upcoming.find(o => o.key === key) ?? (info.upcoming.length === 1 ? info.upcoming[0] : undefined)
    if (!chosen) throw createError({ statusCode: 400, statusMessage: key ? 'That date has passed. Please choose another.' : 'Please choose a date.', data: { fieldId: 'event-date' } })
    const places = Math.min(EVENT_MAX_PLACES_EACH, Math.max(1, Number.parseInt(String(asked?.places ?? '1')) || 1))
    if (chosen.left === 0) throw createError({ statusCode: 409, statusMessage: 'That date is full now. Please choose another.', data: { fieldId: 'event-date' } })
    if (chosen.left !== null && places > chosen.left) {
        throw createError({ statusCode: 409, statusMessage: `Only ${chosen.left} ${chosen.left === 1 ? 'place is' : 'places are'} left on that date. Choose fewer, or another date.`, data: { fieldId: 'event-places' } })
    }
    const data: Record<string, string> = { Event: page.title, Date: occurrenceLabel(chosen) }
    if (info.meta.places || places > 1) data.Places = String(places)
    return { pageId: page.id, key: chosen.key, places, data }
}
