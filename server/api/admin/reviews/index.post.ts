import { and, eq, isNull } from 'drizzle-orm'

/**
 * Add a review a client gave Slate somewhere else (a message, Facebook, Google), with their permission. It's saved
 * as the site owner's own review, so it shows on their Review Slate page for them to edit and they aren't asked
 * again. Platform admins only.
 */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const body = await readBody<Record<string, unknown>>(event)
    const r = cleanSlateReview(body)
    if ('error' in r) throw createError({ statusCode: 400, statusMessage: r.error === 'Tick the box to let Slate show your review' ? 'Tick the box to confirm they’re happy for Slate to show it' : r.error })
    const siteId = String(body.siteId ?? '')
    const site = isUuid(siteId) ? await useDb().query.sites.findFirst({ where: and(eq(schema.sites.id, siteId), isNull(schema.sites.deletedAt)) }) : null
    if (!site) throw createError({ statusCode: 400, statusMessage: 'Choose the site the review is about' })
    const owner = (await billableUser(site))?.user
    if (!owner) throw createError({ statusCode: 400, statusMessage: 'That site has no owner of its own yet. Hand it over first, then add their review.' })
    const [existing] = await useDb().select({ id: schema.slateReviews.id }).from(schema.slateReviews).where(eq(schema.slateReviews.userId, owner.id))
    if (existing) throw createError({ statusCode: 409, statusMessage: `${owner.name} has already left a review. It’s in the list.` })
    await useDb().insert(schema.slateReviews).values({ userId: owner.id, ...r.value, siteId: site.id })
    return { ok: true, name: owner.name }
})
