import { desc, eq } from 'drizzle-orm'

/** Every review of Slate, newest first, ready to copy. Platform admins only; anyone else gets a 404. */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const rows = await useDb().select({ r: schema.slateReviews, name: schema.user.name, email: schema.user.email, site: { name: schema.sites.name, slug: schema.sites.slug, customDomain: schema.sites.customDomain } })
        .from(schema.slateReviews)
        .innerJoin(schema.user, eq(schema.user.id, schema.slateReviews.userId))
        .leftJoin(schema.sites, eq(schema.sites.id, schema.slateReviews.siteId))
        .orderBy(desc(schema.slateReviews.updatedAt))
        .limit(500)
    return rows.map(({ r, name, email, site }) => ({
        id: r.id,
        rating: r.rating,
        text: r.text,
        status: r.status,
        changed: reviewChanged(r),
        usedText: r.usedText,
        usedRating: r.usedRating,
        usedAt: r.usedAt,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        email,
        shownAs: reviewerName(name, site?.name, r.nameStyle),
        site: site?.slug ? { name: site.name, address: siteAddress({ slug: site.slug, customDomain: site.customDomain }) } : null,
        showLink: r.showLink
    }))
})
