import { eq } from 'drizzle-orm'

/** Mark a review as used (keeping the wording you copied), hide it, or put it back to new. Platform admins only. */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const id = getRouterParam(event, 'id') ?? ''
    if (!isUuid(id)) throw createError({ statusCode: 404, statusMessage: 'Review not found' })
    const [r] = await useDb().select().from(schema.slateReviews).where(eq(schema.slateReviews.id, id))
    if (!r) throw createError({ statusCode: 404, statusMessage: 'Review not found' })
    const { status } = await readBody<{ status?: string }>(event)
    if (status === 'used') {
        await useDb().update(schema.slateReviews).set({ status, usedText: r.text, usedRating: r.rating, usedAt: new Date() }).where(eq(schema.slateReviews.id, id))
    } else if (status === 'hidden' || status === 'new') {
        await useDb().update(schema.slateReviews).set({ status }).where(eq(schema.slateReviews.id, id))
    } else {
        throw createError({ statusCode: 400, statusMessage: 'Choose used, hidden or new' })
    }
    return { ok: true }
})
