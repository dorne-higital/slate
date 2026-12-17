/** Leave or change your review of Slate: one per person, so sending again edits the same review */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    const r = cleanSlateReview(await readBody(event))
    if ('error' in r) throw createError({ statusCode: 400, statusMessage: r.error })
    const v = r.value
    // Only a site you belong to can go with your review
    if (v.siteId && !(await reviewableSites(user)).some(s => s.id === v.siteId)) throw createError({ statusCode: 400, statusMessage: 'Choose one of your own sites' })
    const now = new Date()
    await useDb().insert(schema.slateReviews)
        .values({ userId: user.id, ...v, createdAt: now, updatedAt: now })
        .onConflictDoUpdate({ target: schema.slateReviews.userId, set: { ...v, updatedAt: now } })
    return { ok: true }
})
