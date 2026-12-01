import { eq } from 'drizzle-orm'

/** Buy a domain for this site: checks it again, then opens Stripe for a yearly payment. Platform admins only: Slate buys domains for customers. */
export default defineEventHandler(async (event) => {
    const siteId = getRouterParam(event, 'siteId')!
    const { site, user } = await requireSiteAccess(event, siteId, 'owner')
    if (!user.isPlatformAdmin) throw createError({ statusCode: 403, statusMessage: 'We get domains for you. Tell us the one you’d like in Support and we’ll set it up.' })
    // The domain is registered with this email as the contact, so it must be real
    requireVerifiedEmail(user)
    const { domain } = await readBody<{ domain?: string }>(event)
    const name = normaliseDomain(String(domain ?? ''))
    if (!name) throw createError({ statusCode: 400, statusMessage: 'Pick a domain' })
    const [checked] = await checkDomains([name])
    if (!checked!.option.available) throw createError({ statusCode: 409, statusMessage: `${name} can’t be bought: ${checked!.option.reason?.toLowerCase()}.` })

    const db = useDb()
    await startTrial(user.id)
    const { account } = await loadPayer(user.id)
    let customerId = account?.stripeCustomerId
    if (!customerId) {
        customerId = (await stripe('POST', 'customers', { email: user.email, name: user.name, metadata: { userId: user.id } })).id as string
        await db.update(schema.billingAccounts).set({ stripeCustomerId: customerId, updatedAt: new Date() }).where(eq(schema.billingAccounts.userId, user.id))
    }

    const price = checked!.option.price!
    // Yearly Business/Studio customers get their first UK domain's first year free: marked here, recorded once it's bought
    const payer = site.billingUserId ? (await loadPayer(site.billingUserId)).account : null
    const freeFirstYear = freeDomainEligible(payer) && freeDomainCovers(name)
    const [order] = await db.insert(schema.domainOrders).values({ siteId: site.id, userId: user.id, domainName: name, price, simulated: !domainRegistrationLive(), freeFirstYear }).returning()
    const session = await stripe('POST', 'checkout/sessions', {
        mode: 'subscription',
        customer: customerId,
        line_items: [{ quantity: 1, price_data: { currency: 'gbp', unit_amount: price, recurring: { interval: 'year' }, product_data: { name: `Domain: ${name}` } } }],
        metadata: { kind: 'domain', orderId: order!.id },
        subscription_data: { metadata: { kind: 'domain', orderId: order!.id, domain: name } },
        // The domain is registered in the customer's name, so we need their full details
        billing_address_collection: 'required',
        phone_number_collection: { enabled: true },
        customer_update: { name: 'auto', address: 'auto' },
        success_url: appUrl(`/sites/${siteId}/domains?order=${order!.id}`),
        cancel_url: appUrl(`/sites/${siteId}/domains`)
    })
    await db.update(schema.domainOrders).set({ stripeSessionId: session.id }).where(eq(schema.domainOrders.id, order!.id))
    return { url: session.url as string }
})
