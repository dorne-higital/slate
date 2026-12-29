import { and, eq } from 'drizzle-orm'

/** Mark read, mark done / not done, save the private note, confirm an event enquiry's places or give them back. Reading is open to anyone on the site. */
export default defineEventHandler(async (event) => {
    const body = await readBody<{ read?: boolean, done?: boolean, note?: string, released?: boolean, confirmed?: boolean }>(event)
    const changesContent = body.done !== undefined || body.note !== undefined || body.released !== undefined || body.confirmed !== undefined
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, changesContent ? 'editor' : 'viewer')
    const reply = await requireReply(site.id, getRouterParam(event, 'replyId')!)

    const set: Partial<typeof schema.formReplies.$inferInsert> = {}
    if (body.read !== undefined) set.readAt = body.read ? (reply.readAt ?? new Date()) : null
    if (body.done !== undefined) set.doneAt = body.done ? new Date() : null
    if (body.note !== undefined) set.note = String(body.note).slice(0, 5000) || null
    if (body.released !== undefined && reply.eventKey) {
        set.eventReleased = body.released === true
        // Giving a place back undoes a confirmation
        if (set.eventReleased) set.eventConfirmedAt = null
    }
    if (body.confirmed !== undefined && reply.eventKey) {
        set.eventConfirmedAt = body.confirmed ? (reply.eventConfirmedAt ?? new Date()) : null
        // Confirming a place that was given back holds it again
        if (body.confirmed) set.eventReleased = false
    }
    if (!Object.keys(set).length) return toReply(reply)

    // Holding a given-back place again needs room on its date
    if (reply.eventReleased && set.eventReleased === false && reply.eventPageId && reply.eventKey) {
        const page = await useDb().query.pages.findFirst({ where: and(eq(schema.pages.id, reply.eventPageId), eq(schema.pages.siteId, site.id)) })
        if (page) {
            const meta = eventMetaOf(page)
            const taken = (await placesTaken(site.id, [page.id])).get(page.id)
            const left = placesLeft(meta, taken, reply.eventKey)
            if (left !== null && left < (reply.eventPlaces ?? 1)) {
                throw createError({ statusCode: 409, statusMessage: `That date only has ${left === 0 ? 'no places' : left === 1 ? '1 place' : `${left} places`} left. Give someone else’s place back first.` })
            }
        }
    }

    const [updated] = await useDb().update(schema.formReplies).set(set).where(eq(schema.formReplies.id, reply.id)).returning()

    // Tell the person (Emails › Event: place confirmed / place given back), only when it actually changed
    const confirmedNow = !reply.eventConfirmedAt && !!updated!.eventConfirmedAt
    const releasedNow = !reply.eventReleased && updated!.eventReleased
    if (confirmedNow || releasedNow) {
        const about = await eventEmailFor(site, updated!)
        if (about) void sendCustomerEmail(event, site, confirmedNow ? 'eventConfirmed' : 'eventReleased', about.to, about.context)
    }
    return toReply(updated!)
})
