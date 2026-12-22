/**
 * Set up payments: opens Stripe Checkout for the card plan Slate has set for them (Admin → Billing), at that price.
 * Clients don't pick plans themselves any more. People already paying manage their card in the portal.
 */
export default defineEventHandler(async (event) => {
    const { site, user } = await requirePayer(event)
    const summary = await siteBilling(site, user.id)
    const { account } = await loadPayer(user.id)
    if (account?.stripeSubscriptionId && summary.status !== 'expired') return { url: await portalUrl(account.stripeCustomerId!, site.id) }
    if (!summary.waitingForCard || !account?.customPriceId) throw createError({ statusCode: 400, statusMessage: 'Slate will set up your plan with you. Get in touch if you’d like to start.' })
    const customer = account.stripeCustomerId ?? await ensureCustomer(user)
    // Stripe Checkout only takes a start date at least 2 days ahead; anything sooner is charged today
    const start = account.firstPaymentAt && account.firstPaymentAt.getTime() > Date.now() + 48 * 3600 * 1000 ? Math.floor(account.firstPaymentAt.getTime() / 1000) : undefined
    const session = await stripe('POST', 'checkout/sessions', {
        mode: 'subscription',
        customer,
        client_reference_id: user.id,
        line_items: [{ price: account.customPriceId, quantity: 1 }],
        subscription_data: { metadata: { userId: user.id }, trial_end: start },
        customer_update: { name: 'auto', address: 'auto' },
        billing_address_collection: 'auto',
        tax_id_collection: { enabled: true },
        payment_method_collection: 'always',
        success_url: appUrl(`/sites/${site.id}/billing?done=1`),
        cancel_url: appUrl(`/sites/${site.id}/billing`)
    })
    return { url: session.url as string }
})
