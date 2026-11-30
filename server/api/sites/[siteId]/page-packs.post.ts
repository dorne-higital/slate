import { eq } from 'drizzle-orm'

/**
 * Business: add or remove a pack of 10 extra pages for this site ({ change: 1 | -1 }).
 * Only the person who pays, on an active Business subscription. Stripe prorates the charge.
 */
export default defineEventHandler(async (event) => {
    const { site, user } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'viewer')
    if (site.billingUserId !== user.id) throw createError({ statusCode: 403, statusMessage: 'Only the person who pays for this site can change its extra pages.' })
    const { change } = await readBody<{ change?: number }>(event)
    if (change !== 1 && change !== -1) throw createError({ statusCode: 400, statusMessage: 'Choose to add or remove a pack.' })

    const pages = await sitePages(site)
    const packs = site.extraPagePacks + change
    if (packs < 0) throw createError({ statusCode: 400, statusMessage: 'This site has no extra pages to remove.' })
    if (packs > 20) throw createError({ statusCode: 400, statusMessage: 'That’s as many extra pages as a site can have. Studio has room for 100 pages per site.' })
    const newLimit = pageLimit(pages.limits, packs)
    if (pages.used > newLimit) {
        throw createError({ statusCode: 400, statusMessage: `This site has ${pages.used} pages, and would only have room for ${newLimit}. Delete some pages first.` })
    }

    const { account } = await loadPayer(user.id)
    const active = !!account?.stripeSubscriptionId && accountStatus(account, false) === 'active'
    if (!active || !findPlan(account!.plan)?.limits.pagePacks) {
        throw createError({ statusCode: 400, statusMessage: 'Extra pages come with the Business plan. Choose it below first.' })
    }

    const db = useDb()
    await db.update(schema.sites).set({ extraPagePacks: packs, updatedAt: new Date() }).where(eq(schema.sites.id, site.id))
    try {
        await syncPagePacks(user.id)
    } catch (err) {
        // Charge didn't change, so neither do the pages
        await db.update(schema.sites).set({ extraPagePacks: site.extraPagePacks }).where(eq(schema.sites.id, site.id))
        throw err
    }
    return { packs, limit: newLimit }
})
