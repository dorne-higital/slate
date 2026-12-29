import { and, asc, eq, isNotNull } from 'drizzle-orm'

const EVENT_KEYS = new Set(['Event', 'Date', 'Places'])

/** The first answer whose question matches, e.g. "Your name" or "Email address" */
function answer(data: Record<string, string>, test: RegExp) {
    const key = Object.keys(data).find(k => !EVENT_KEYS.has(k) && test.test(k))
    return key ? String(data[key] ?? '').trim() : ''
}

/** Everyone who's asked for a place on this event, date by date, for the People list on the Events screen */
export default defineEventHandler(async (event): Promise<EventPerson[]> => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!)
    const page = await requireEvent(site.id, getRouterParam(event, 'eventId')!)
    const rows = await useDb().select().from(schema.formReplies)
        .where(and(eq(schema.formReplies.siteId, site.id), eq(schema.formReplies.eventPageId, page.id), isNotNull(schema.formReplies.eventKey)))
        .orderBy(asc(schema.formReplies.eventKey), asc(schema.formReplies.createdAt))
        .limit(5000)
    return rows.map(r => ({
        replyId: r.id,
        formId: r.formId,
        key: r.eventKey!,
        dateLabel: String(r.data.Date ?? ''),
        name: answer(r.data, /name/i),
        email: answer(r.data, /e-?mail/i),
        phone: answer(r.data, /phone|mobile|tel/i),
        places: r.eventPlaces ?? 1,
        status: r.eventReleased ? 'released' : r.eventConfirmedAt ? 'confirmed' : 'held',
        createdAt: r.createdAt.toISOString()
    }))
})
