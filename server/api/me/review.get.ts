import { and, eq, isNull, lt } from 'drizzle-orm'

/** Your review of Slate, if you've left one, and the sites you can name in it */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    const [review] = await useDb().select().from(schema.slateReviews).where(eq(schema.slateReviews.userId, user.id))
    const sites = (await reviewableSites(user)).map(s => ({ id: s.id, name: s.name }))
    // The dashboard's reminder: for people who have owned a site for 14 days (from when it became theirs, so a site
    // handed over counts from the hand-over), until they review
    const prompt = !review && !user.isPlatformAdmin && (await useDb().select({ id: schema.sites.id }).from(schema.sites)
        .innerJoin(schema.siteMembers, eq(schema.siteMembers.siteId, schema.sites.id))
        .where(and(eq(schema.siteMembers.userId, user.id), eq(schema.siteMembers.role, 'owner'), isNull(schema.sites.deletedAt), lt(schema.siteMembers.createdAt, new Date(Date.now() - 14 * 86400000))))
        .limit(1)).length > 0
    return {
        prompt,
        review: review ? { rating: review.rating, text: review.text, nameStyle: review.nameStyle, siteId: review.siteId, showLink: review.showLink, updatedAt: review.updatedAt } : null,
        sites
    }
})
