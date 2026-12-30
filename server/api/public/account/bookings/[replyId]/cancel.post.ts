import { and, eq } from 'drizzle-orm'

/** A customer cancelling one of their own bookings: the places go back, and both they and the site are told */
export default defineEventHandler(async (event) => {
    const site = await requireCustomerSite(event)
    requireSameOriginHost(event)
    const customer = await requireCustomer(event, site)
    const id = getRouterParam(event, 'replyId') ?? ''
    const booking = (await customerBookings(site.id, customer.email)).find(b => b.id === id)
    if (!booking) throw createError({ statusCode: 404, statusMessage: 'That booking isn’t in your account.' })
    if (booking.state === 'cancelled' || booking.state === 'released') return { ok: true, state: booking.state }
    if (booking.eventCancelled) throw createError({ statusCode: 409, statusMessage: `${site.name} has already cancelled this, so there’s nothing to cancel.` })
    if (!booking.upcoming || !cancelAllowed(booking.key, cleanCustomerSettings(site.customers), ukNow())) {
        throw createError({ statusCode: 409, statusMessage: `This can’t be cancelled online any more. Get in touch with ${site.name} instead.` })
    }
    await useDb().update(schema.formReplies).set({ eventReleased: true, eventCancelledAt: new Date() })
        .where(and(eq(schema.formReplies.id, booking.id), eq(schema.formReplies.siteId, site.id)))
    // The places show as free again on the site's pages
    await bumpSiteCache()
    void sendCustomerEmail(event, site, 'eventCancelled', customer.email, { name: customer.name, event: booking.event, date: booking.date, places: booking.places, eventPath: booking.path })
    void notifyCustomerCancelled(event, site, booking, customer)
    return { ok: true, state: 'cancelled' }
})
