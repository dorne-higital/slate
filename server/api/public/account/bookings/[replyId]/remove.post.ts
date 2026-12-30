import { and, eq } from 'drizzle-orm'

/** A customer clearing a cancelled or finished booking from their account. The site keeps the reply */
export default defineEventHandler(async (event) => {
    const site = await requireCustomerSite(event)
    requireSameOriginHost(event)
    const customer = await requireCustomer(event, site)
    const id = getRouterParam(event, 'replyId') ?? ''
    const booking = (await customerBookings(site.id, customer.email)).find(b => b.id === id)
    if (!booking) throw createError({ statusCode: 404, statusMessage: 'That booking isn’t in your account.' })
    if (!customerCanRemove(booking)) throw createError({ statusCode: 409, statusMessage: 'This booking is still on. Cancel it first if you can’t go.' })
    await useDb().update(schema.formReplies).set({ customerHiddenAt: new Date() })
        .where(and(eq(schema.formReplies.id, booking.id), eq(schema.formReplies.siteId, site.id)))
    return { ok: true }
})
