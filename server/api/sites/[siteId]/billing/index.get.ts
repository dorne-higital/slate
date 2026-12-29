/**
 * The site's plan and what it includes, and for the person who pays: card, billing details and invoices from Stripe.
 * A platform admin sees exactly what the payer sees (billing.viewingAs says whose page it is).
 */
export default defineEventHandler(async (event) => {
    const { site, user } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!)
    const billing = await siteBilling(site, user.id, user.isPlatformAdmin)
    const { used, limit } = await sitePages(site)
    const [forms, people, storage] = await Promise.all([siteFormCount(site.id), sitePeopleCount(site.id), storageUsed(site)])
    const usage = { sites: site.billingUserId ? await billedSiteCount(site.billingUserId) : 1, pages: used, forms, people, storageBytes: storage }
    const base = { billing, sitesUsed: usage.sites, usage, pages: { used, limit }, card: null, details: null, invoices: [] as unknown[] }
    if (!billing.youPay || !stripeConfigured() || !site.billingUserId) return base

    const { account } = await loadPayer(site.billingUserId)
    if (!account?.stripeCustomerId) return base
    const [customer, invoices, sub] = await Promise.all([
        stripe('GET', `customers/${account.stripeCustomerId}`, { expand: ['tax_ids', 'invoice_settings.default_payment_method'] }),
        stripe<{ data: Record<string, any>[] }>('GET', 'invoices', { customer: account.stripeCustomerId, limit: 12 }),
        account.stripeSubscriptionId ? stripe('GET', `subscriptions/${account.stripeSubscriptionId}`, { expand: ['default_payment_method'] }) : Promise.resolve(null)
    ])
    const pm = sub?.default_payment_method ?? customer.invoice_settings?.default_payment_method
    const a = customer.address
    return {
        ...base,
        card: pm?.card ? { brand: pm.card.brand, last4: pm.card.last4, expMonth: pm.card.exp_month, expYear: pm.card.exp_year } : null,
        details: {
            name: customer.name ?? '',
            address: a ? [a.line1, a.line2, a.city, a.postal_code].filter(Boolean).join(', ') : '',
            taxId: customer.tax_ids?.data?.[0]?.value ?? ''
        },
        nextPayment: sub && !sub.cancel_at_period_end ? { amount: (sub.items?.data ?? []).reduce((n: number, i: Record<string, any>) => n + (i.price?.unit_amount ?? 0) * (i.quantity ?? 1), 0) || null, date: sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null } : null,
        invoices: invoices.data.filter(i => i.status !== 'draft').map(i => ({
            id: i.id,
            date: new Date(i.created * 1000).toISOString(),
            description: i.metadata?.kind === 'custom' ? (i.lines?.data ?? []).map((l: Record<string, any>) => l.description).filter(Boolean).reverse().join(', ') || 'Invoice' : invoiceLine(i.lines?.data?.[0]),
            amount: i.total,
            status: i.status,
            pdf: i.invoice_pdf,
            url: i.hosted_invoice_url
        }))
    }
})

/** "Website, monthly" for the agreed price, a domain's own line, or Stripe's wording for anything else. */
function invoiceLine(line: Record<string, any> | undefined) {
    const domain = /Domain: (\S+)/.exec(line?.description ?? '')
    if (domain) return `Domain ${domain[1]}, yearly`
    const interval = line?.price?.recurring?.interval
    if (interval) return `Website, ${interval === 'year' ? 'yearly' : 'monthly'}`
    return line?.description ?? 'Slate website'
}
