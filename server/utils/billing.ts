import { and, eq, isNull, sql } from 'drizzle-orm'
import type { H3Event } from 'h3'

type Site = typeof schema.sites.$inferSelect
type Account = typeof schema.billingAccounts.$inferSelect

const PAYING = new Set(['active', 'trialing'])

export function accountStatus(account: Account | null | undefined, payerIsAdmin: boolean): BillingStatus {
    if (!account || payerIsAdmin) return 'comped'
    // A free plan from Slate: no subscription. Cancelling one sets an end date (currentPeriodEnd) instead.
    if (account.freePlan) return account.cancelAtPeriodEnd && account.currentPeriodEnd && account.currentPeriodEnd <= new Date() ? 'expired' : 'active'
    // A record that never had a trial, a plan or a subscription was only made to hold a Stripe customer
    // (a special price or a one-off invoice from admin): the site stays free, as with no record at all.
    // An ended subscription sets the trial end to 1970, so it still counts as paused below.
    if (!account.trialEndsAt && !account.status && !account.stripeSubscriptionId) return 'comped'
    if (account.status && PAYING.has(account.status)) return 'active'
    if (account.status === 'past_due') return 'past_due'
    if (account.trialEndsAt && account.trialEndsAt > new Date() && !account.stripeSubscriptionId) return 'trial'
    return 'expired'
}

/** The features an account has: a free plan's own, or the paid subscription's. */
export function accountPlan(account: Account | null | undefined): PlanKey | null {
    return (findPlan(account?.freePlan ? account.customPlan : account?.plan)?.key ?? null) as PlanKey | null
}

/** The plan Slate has set for this account in Admin → Billing, if any. */
export function agreedPlanOf(account: Account | null | undefined): AgreedPlan | null {
    const plan = findPlan(account?.customPlan)?.key as PlanKey | undefined
    if (!account || !plan) return null
    if (account.freePlan) return { plan, interval: null, amount: 0, collection: null, daysUntilDue: null, firstPaymentAt: null, free: true }
    if (!account.customPriceId || !account.customAmount) return null
    return {
        plan,
        interval: (account.customInterval as BillingInterval | null) ?? 'month',
        amount: account.customAmount,
        collection: account.collection === 'invoice' ? 'invoice' : 'card',
        daysUntilDue: account.daysUntilDue ?? null,
        firstPaymentAt: account.firstPaymentAt?.toISOString() ?? null,
        free: false
    }
}

export async function loadPayer(userId: string | null) {
    if (!userId) return { account: null, payer: null }
    const db = useDb()
    const [account, payer] = await Promise.all([
        db.query.billingAccounts.findFirst({ where: eq(schema.billingAccounts.userId, userId) }),
        db.query.user.findFirst({ where: eq(schema.user.id, userId), columns: { id: true, name: true, isPlatformAdmin: true } })
    ])
    return { account: account ?? null, payer: payer ?? null }
}

/** The plan a site runs on right now, and its limits. */
export async function siteBilling(site: Site, viewerId?: string): Promise<BillingSummary> {
    if (!site.billingUserId) return summary('comped', null, null, false)
    const { account, payer } = await loadPayer(site.billingUserId)
    const status = accountStatus(account, !!payer?.isPlatformAdmin)
    return summary(status, account, payer?.name ?? null, viewerId === site.billingUserId)
}

function summary(status: BillingStatus, account: Account | null, payerName: string | null, youPay: boolean): BillingSummary {
    const plan = accountPlan(account)
    const limits = limitsFor(status, plan)
    const agreed = status === 'comped' ? null : agreedPlanOf(account)
    return {
        status,
        plan: status === 'trial' ? null : plan,
        interval: account?.freePlan ? null : (account?.interval as BillingInterval | null) ?? null,
        trialEndsAt: account?.trialEndsAt?.toISOString() ?? null,
        currentPeriodEnd: account?.currentPeriodEnd?.toISOString() ?? null,
        cancelAtPeriodEnd: account?.cancelAtPeriodEnd ?? false,
        // Infinity isn't JSON; null means unlimited
        limits,
        payerName,
        youPay,
        specialPrice: account?.customPriceId && findPlan(account.customPlan) && account.customAmount
            ? { plan: account.customPlan as PlanKey, interval: account.customInterval as BillingInterval, amount: account.customAmount }
            : null,
        freeDomain: freeDomainEligible(account),
        agreed,
        waitingForCard: !!agreed && !agreed.free && agreed.collection === 'card' && !account?.stripeSubscriptionId
    }
}

/** Visitors can't see a site whose trial ran out with no plan chosen. */
export async function isSitePaused(site: Site) {
    if (!site.billingUserId) return false
    const { account, payer } = await loadPayer(site.billingUserId)
    return accountStatus(account, !!payer?.isPlatformAdmin) === 'expired'
}

/** Throws a friendly 402 when a site's plan doesn't allow something. */
export async function requireWithinPlan(site: Site, check: (limits: PlanLimits) => boolean, message: string) {
    if (!site.billingUserId) return
    const { account, payer } = await loadPayer(site.billingUserId)
    const status = accountStatus(account, !!payer?.isPlatformAdmin)
    if (!check(limitsFor(status, accountPlan(account)))) {
        throw createError({ statusCode: 402, statusMessage: `${message} Change plan in Billing to do this.` })
    }
}

export async function startTrial(userId: string) {
    await useDb().insert(schema.billingAccounts)
        .values({ userId, trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 24 * 3600 * 1000) })
        .onConflictDoNothing()
}

/** Sites billed to this person that still exist. */
export async function billedSiteCount(userId: string) {
    const rows = await useDb().select({ id: schema.sites.id }).from(schema.sites)
        .where(and(eq(schema.sites.billingUserId, userId), isNull(schema.sites.deletedAt)))
    return rows.length
}

/** Copies a Stripe subscription onto the account it belongs to. */
export async function syncSubscription(sub: Record<string, any>) {
    const db = useDb()
    const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id
    const userId = sub.metadata?.userId
        ?? (await db.query.billingAccounts.findFirst({ where: eq(schema.billingAccounts.stripeCustomerId, customerId) }))?.userId
    if (!userId) {
        console.error('[billing] subscription with no account', sub.id)
        return
    }
    // A Studio subscription can also carry an extra-site line, so look for the plan's own line
    // Special prices have no lookup key; they carry the plan in metadata.slate_plan
    const planOf = (i: Record<string, any>) => /^slate_(starter|business|studio)_(?:monthly|yearly)$/.exec(i.price?.lookup_key ?? '')?.[1] ?? (findPlan(i.price?.metadata?.slate_plan)?.key)
    const planItem = (sub.items?.data ?? []).find((i: Record<string, any>) => planOf(i))
    const planKey = planItem ? planOf(planItem) : null
    const match = planKey ? [null, planKey, planItem.price?.recurring?.interval === 'year' ? 'yearly' : 'monthly'] as const : null
    const ended = ['canceled', 'incomplete_expired'].includes(sub.status)
    await db.insert(schema.billingAccounts).values({ userId }).onConflictDoNothing()
    const before = await db.query.billingAccounts.findFirst({ where: eq(schema.billingAccounts.userId, userId) })
    // A late event about a subscription that already ended (or was replaced) changes nothing
    if (ended && before?.stripeSubscriptionId !== sub.id) return
    // A new subscription Slate didn't set up (an old checkout page, a second tab, a price since changed) is cancelled
    // rather than taken on, and admins are told so they can refund anything it took
    if (!ended && before && sub.id !== before.stripeSubscriptionId) {
        const live = before.stripeSubscriptionId && before.status && !['canceled', 'incomplete_expired'].includes(before.status)
        const wrongPrice = before.customPriceId && planItem?.price?.id !== before.customPriceId
        if (live || wrongPrice || before.freePlan) {
            await stripe('DELETE', `subscriptions/${sub.id}`).catch(err => console.error('[billing] stray subscription not cancelled', sub.id, err))
            await alertPlatformAdmins('A payment set-up was stopped', `A new Stripe subscription (${sub.id}) for customer ${customerId} didn't match the plan set in Admin › Billing, so it was cancelled. If Stripe took a payment for it, refund it in Stripe.`).catch(() => {})
            return
        }
    }
    if (before?.freePlan) {
        // A free plan replaced this subscription: only forget the subscription, so a late event can't undo the free plan
        if (ended) await db.update(schema.billingAccounts).set({ stripeSubscriptionId: null, status: null, updatedAt: new Date() }).where(eq(schema.billingAccounts.userId, userId))
        return
    }
    await db.update(schema.billingAccounts).set({
        stripeCustomerId: customerId,
        stripeSubscriptionId: ended ? null : sub.id,
        status: sub.status,
        plan: match?.[1] ?? null,
        interval: match ? (match[2] === 'monthly' ? 'month' : 'year') : null,
        currentPeriodEnd: sub.current_period_end ? new Date(sub.current_period_end * 1000) : null,
        cancelAtPeriodEnd: !!sub.cancel_at_period_end,
        // Once someone has paid, an ended subscription means paused, not back on trial
        trialEndsAt: ended ? new Date(0) : undefined,
        // The plan Slate set has ended with it, so Billing doesn't offer to start it again
        ...(ended ? NO_AGREED_PLAN : {}),
        updatedAt: new Date()
    }).where(eq(schema.billingAccounts.userId, userId))
    await syncPagePacks(userId).catch(err => console.error('[billing] page packs sync failed', err))
}

export function appUrl(path: string) {
    const { appHost } = useRuntimeConfig().public
    return `${appHost.startsWith('localhost') ? 'http' : 'https'}://${appHost}${path}`
}

export async function portalUrl(customerId: string, siteId: string) {
    const configuration = useRuntimeConfig().stripePortalConfig || undefined
    const session = await stripe('POST', 'billing_portal/sessions', { customer: customerId, configuration, return_url: appUrl(`/sites/${siteId}/billing`) })
    return session.url as string
}

/** Limits for whoever pays for this site (or comped limits if nobody does). */
export async function payerLimits(site: Site) {
    if (!site.billingUserId) return { status: 'comped' as BillingStatus, limits: limitsFor('comped', null) }
    const { account, payer } = await loadPayer(site.billingUserId)
    const status = accountStatus(account, !!payer?.isPlatformAdmin)
    return { status, limits: limitsFor(status, accountPlan(account)) }
}

/** Bytes of uploads across every site this site's payer pays for (or just this site). */
export async function storageUsed(site: Site) {
    const db = useDb()
    const r = site.billingUserId
        ? await db.execute<{ n: number }>(sql`select coalesce(sum(m.size), 0)::bigint n from media m join sites s on s.id = m.site_id where s.billing_user_id = ${site.billingUserId}`)
        : await db.execute<{ n: number }>(sql`select coalesce(sum(size), 0)::bigint n from media where site_id = ${site.id}`)
    return Number(r.rows[0]?.n ?? 0)
}

/**
 * Studio: keeps the subscription's extra-site line equal to the sites above those included.
 * Called after a site is created, deleted or restored. Stripe prorates the change.
 */
export async function syncExtraSites(userId: string) {
    const { account, payer } = await loadPayer(userId)
    if (!account?.stripeSubscriptionId || payer?.isPlatformAdmin || accountStatus(account, false) !== 'active') return
    const limits = limitsFor('active', accountPlan(account))
    if (!limits.extraSiteMonthly) return
    const extras = Math.max(0, await billedSiteCount(userId) - limits.sites)
    await syncAddOnLine(account.stripeSubscriptionId, /^slate_extra_site_/, EXTRA_SITE_LOOKUP((account.interval as BillingInterval) ?? 'month'), extras, 'Extra sites aren’t available right now. Please try again later.')
}

/** Keeps one add-on line on the subscription at `quantity` (removed at 0). Stripe prorates the change. */
async function syncAddOnLine(subscriptionId: string, match: RegExp, lookupKey: string, quantity: number, unavailable: string) {
    const sub = await stripe('GET', `subscriptions/${subscriptionId}`)
    const item = (sub.items?.data ?? []).find((i: Record<string, any>) => match.test(i.price?.lookup_key ?? ''))
    if (!quantity) {
        if (item) await stripe('DELETE', `subscription_items/${item.id}`, { proration_behavior: 'create_prorations' })
        return
    }
    if (item) {
        if (item.quantity !== quantity) await stripe('POST', `subscription_items/${item.id}`, { quantity, proration_behavior: 'create_prorations' })
        return
    }
    const prices = await stripe<{ data: { id: string }[] }>('GET', 'prices', { lookup_keys: [lookupKey], active: true })
    if (!prices.data[0]) throw createError({ statusCode: 503, statusMessage: unavailable })
    await stripe('POST', 'subscription_items', { subscription: subscriptionId, price: prices.data[0].id, quantity, proration_behavior: 'create_prorations' })
}

/**
 * Business: keeps the subscription's extra-pages line equal to the packs bought across this person's sites.
 * On a plan without packs (or no paid plan), the packs are dropped and the line removed.
 */
export async function syncPagePacks(userId: string) {
    const db = useDb()
    const { account, payer } = await loadPayer(userId)
    if (payer?.isPlatformAdmin) return
    const active = !!account?.stripeSubscriptionId && accountStatus(account, false) === 'active'
    const allowed = active && limitsFor('active', accountPlan(account)).pagePacks
    if (!allowed) {
        await db.update(schema.sites).set({ extraPagePacks: 0 }).where(and(eq(schema.sites.billingUserId, userId), sql`${schema.sites.extraPagePacks} > 0`))
        if (!active) return
    }
    const r = await db.execute<{ n: number }>(sql`select coalesce(sum(extra_page_packs), 0)::int n from sites where billing_user_id = ${userId} and deleted_at is null`)
    const packs = allowed ? Number(r.rows[0]?.n ?? 0) : 0
    const interval = (account!.interval as BillingInterval) ?? 'month'
    await syncAddOnLine(account!.stripeSubscriptionId!, /^slate_extra_pages_/, PAGE_PACK_LOOKUP(interval), packs, 'Extra pages aren’t available right now. Please try again later.')
}

/** Pages a site has, and how many it may have with its plan and packs. */
export async function sitePages(site: Site) {
    const r = await useDb().execute<{ n: number }>(sql`select count(*)::int n from pages where site_id = ${site.id}`)
    const { limits } = await payerLimits(site)
    return { used: Number(r.rows[0]?.n ?? 0), packs: site.extraPagePacks, limit: pageLimit(limits, site.extraPagePacks), limits }
}

/** Throws a friendly 402 when the site has no room for another page, pointing at extra pages on Business. */
export async function requirePageRoom(site: Site) {
    const p = await sitePages(site)
    if (p.used < p.limit) return
    const more = p.limits.pagePacks ? `Add ${PAGE_PACK.pages} more pages for ${formatPence(PAGE_PACK.monthly)} a month in Billing.` : 'Change plan in Billing for more.'
    throw createError({ statusCode: 402, statusMessage: `You’ve used all ${p.limit} pages on this site. ${more} Projects count as pages.` })
}

/** The site in the route, for the person who pays for it (owner role). Anyone else gets a 403. */
export async function requirePayer(event: H3Event) {
    const { site, user } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'owner')
    if (site.billingUserId !== user.id) throw createError({ statusCode: 403, statusMessage: 'Only the person who pays for this site can do this' })
    return { site, user }
}

// Last in the file: Nuxt's auto-import scanner drops the export straight after an object literal
/** The columns holding an agreed plan, emptied. */
export const NO_AGREED_PLAN = { customPriceId: null, customPlan: null, customInterval: null, customAmount: null, collection: null, daysUntilDue: null, firstPaymentAt: null, freePlan: false }
