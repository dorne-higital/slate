import { eq } from 'drizzle-orm'

/**
 * What a client's agreement includes: pages, forms, people, storage, websites and features. Applies at once and
 * never touches Stripe (the price is set separately). { copyFrom: siteId } copies another client's.
 */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    const site = await clientSite(getRouterParam(event, 'siteId')!)
    const { payer, account } = await clientPayer(site)
    const body = await readBody<{ included?: unknown, copyFrom?: unknown }>(event)
    const defaults = await getDefaultIncluded()
    let included: Included
    if (typeof body?.copyFrom === 'string') {
        const from = await clientSite(body.copyFrom)
        const { account: fromAccount } = await loadPayer(from.billingUserId)
        included = fromAccount?.included ?? defaults
    } else {
        included = cleanIncluded(body?.included, account?.included ?? defaults)
    }
    await useDb().update(schema.billingAccounts).set({ included, updatedAt: new Date() }).where(eq(schema.billingAccounts.userId, payer.id))
    return { included }
})
