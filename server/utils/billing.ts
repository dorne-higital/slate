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

/** The agreement Slate has set for this account in Admin › Clients, if any. */
export function agreedPlanOf(account: Account | null | undefined): AgreedPlan | null {
    if (!account) return null
    if (account.freePlan) return { interval: null, amount: 0, collection: null, daysUntilDue: null, firstPaymentAt: null, free: true }
    if (!account.customPriceId || !account.customAmount) return null
    return {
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

/**
 * What a site runs on right now, and what's included. A platform admin who doesn't pay sees the payer's own view
 * (viewingAs), so Billing shows them exactly what the client sees.
 */
export async function siteBilling(site: Site, viewerId?: string, viewerIsAdmin = false): Promise<BillingSummary> {
    const defaults = await getDefaultIncluded()
    if (!site.billingUserId) return summary('comped', null, null, false, defaults)
    const { account, payer } = await loadPayer(site.billingUserId)
    const status = accountStatus(account, !!payer?.isPlatformAdmin)
    const asPayer = viewerIsAdmin && viewerId !== site.billingUserId && status !== 'comped'
    const s = summary(status, account, payer?.name ?? null, viewerId === site.billingUserId || asPayer, defaults)
    return asPayer ? { ...s, viewingAs: { name: payer?.name ?? 'the client' } } : s
}

function summary(status: BillingStatus, account: Account | null, payerName: string | null, youPay: boolean, defaults: Included): BillingSummary {
    const agreed = status === 'comped' ? null : agreedPlanOf(account)
    return {
        status,
        interval: account?.freePlan ? null : (account?.interval as BillingInterval | null) ?? (agreed?.interval ?? null),
        trialEndsAt: account?.trialEndsAt?.toISOString() ?? null,
        currentPeriodEnd: account?.currentPeriodEnd?.toISOString() ?? null,
        cancelAtPeriodEnd: account?.cancelAtPeriodEnd ?? false,
        limits: limitsFor(status, account?.included ?? null, defaults),
        payerName,
        youPay,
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

/** Throws a friendly 402 when what's included doesn't allow something. */
export async function requireWithinPlan(site: Site, check: (limits: Included) => boolean, message: string) {
    if (!site.billingUserId) return
    const { limits } = await payerLimits(site)
    if (!check(limits)) throw createError({ statusCode: 402, statusMessage: `${message} ${ASK_FOR_MORE}` })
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
    // The agreed price's line (older subscriptions may also carry page-pack or extra-site lines)
    const items: Record<string, any>[] = sub.items?.data ?? []
    const planItem = items.find(i => !/^slate_extra_/.test(i.price?.lookup_key ?? '')) ?? items[0]
    const interval = planItem?.price?.recurring?.interval === 'year' ? 'year' : planItem ? 'month' : null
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
        interval,
        currentPeriodEnd: sub.current_period_end ? new Date(sub.current_period_end * 1000) : null,
        cancelAtPeriodEnd: !!sub.cancel_at_period_end,
        // Once someone has paid, an ended subscription means paused, not back on trial
        trialEndsAt: ended ? new Date(0) : undefined,
        // The plan Slate set has ended with it, so Billing doesn't offer to start it again
        ...(ended ? NO_AGREED_PLAN : {}),
        updatedAt: new Date()
    }).where(eq(schema.billingAccounts.userId, userId))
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

/** What's included for whoever pays for this site (everything if nobody does). */
export async function payerLimits(site: Site) {
    const defaults = await getDefaultIncluded()
    if (!site.billingUserId) return { status: 'comped' as BillingStatus, limits: COMPED_INCLUDED }
    const { account, payer } = await loadPayer(site.billingUserId)
    const status = accountStatus(account, !!payer?.isPlatformAdmin)
    return { status, limits: limitsFor(status, account?.included ?? null, defaults) }
}

/** Forms a site has, for what's included. */
export async function siteFormCount(siteId: string) {
    const r = await useDb().execute<{ n: number }>(sql`select count(*)::int n from forms where site_id = ${siteId}`)
    return Number(r.rows[0]?.n ?? 0)
}

/** People on a site plus open invitations: the same count the invite limit uses. */
export async function sitePeopleCount(siteId: string) {
    const { members, invites } = await loadPeople(siteId, 'owner')
    return members.length + invites.length
}

/** Bytes of uploads across every site this site's payer pays for (or just this site). */
export async function storageUsed(site: Site) {
    const db = useDb()
    const r = site.billingUserId
        ? await db.execute<{ n: number }>(sql`select coalesce(sum(m.size), 0)::bigint n from media m join sites s on s.id = m.site_id where s.billing_user_id = ${site.billingUserId}`)
        : await db.execute<{ n: number }>(sql`select coalesce(sum(size), 0)::bigint n from media where site_id = ${site.id}`)
    return Number(r.rows[0]?.n ?? 0)
}

/** Pages a site has, and how many its agreement includes. */
export async function sitePages(site: Site) {
    const r = await useDb().execute<{ n: number }>(sql`select count(*)::int n from pages where site_id = ${site.id}`)
    const { limits } = await payerLimits(site)
    return { used: Number(r.rows[0]?.n ?? 0), limit: limits.pagesPerSite, limits }
}

/** Throws a friendly 402 when the site has no room for another page. Existing pages can always be edited. */
export async function requirePageRoom(site: Site) {
    const p = await sitePages(site)
    if (p.used < p.limit) return
    throw createError({ statusCode: 402, statusMessage: `You’ve used all ${p.limit} pages your plan includes on this site. Projects and events count as pages. ${ASK_FOR_MORE}` })
}

/** The site in the route, for the person who pays for it (owner role). Anyone else gets a 403. */
export async function requirePayer(event: H3Event) {
    const { site, user } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'owner')
    if (site.billingUserId !== user.id) throw createError({ statusCode: 403, statusMessage: 'Only the person who pays for this site can do this' })
    return { site, user }
}

/** Where a client goes when they reach a limit: Slate agrees more with them */
export const ASK_FOR_MORE = 'Ask us for more in Support.'

// Last in the file: Nuxt's auto-import scanner drops the export straight after an object literal
/** The columns holding an agreed plan, emptied. */
export const NO_AGREED_PLAN = { customPriceId: null, customPlan: null, customInterval: null, customAmount: null, collection: null, daysUntilDue: null, firstPaymentAt: null, freePlan: false }
