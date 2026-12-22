import { and, asc, desc, eq, inArray, isNull, type SQL } from 'drizzle-orm'
import type { H3Event } from 'h3'

type Site = typeof schema.sites.$inferSelect

/** Who a platform admin bills for a site: its payer, or (if Slate covers it) its first owner who isn't an admin. */
export async function billableUser(site: Site) {
    const db = useDb()
    if (site.billingUserId) {
        const u = await db.query.user.findFirst({ where: eq(schema.user.id, site.billingUserId), columns: { id: true, name: true, email: true, isPlatformAdmin: true } })
        if (u && !u.isPlatformAdmin) return { user: u, isPayer: true }
    }
    const owners = await db.select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, isPlatformAdmin: schema.user.isPlatformAdmin })
        .from(schema.siteMembers).innerJoin(schema.user, eq(schema.user.id, schema.siteMembers.userId))
        .where(and(eq(schema.siteMembers.siteId, site.id), eq(schema.siteMembers.role, 'owner')))
        .orderBy(asc(schema.siteMembers.createdAt))
    const owner = owners.find(o => !o.isPlatformAdmin)
    return owner ? { user: owner, isPayer: false } : null
}

export async function ensureCustomer(user: { id: string, name: string, email: string }) {
    const db = useDb()
    await db.insert(schema.billingAccounts).values({ userId: user.id }).onConflictDoNothing()
    const account = await db.query.billingAccounts.findFirst({ where: eq(schema.billingAccounts.userId, user.id) })
    if (account?.stripeCustomerId) return account.stripeCustomerId
    const customer = await adminStripe('POST', 'customers', { email: user.email, name: user.name, metadata: { userId: user.id } })
    await db.update(schema.billingAccounts).set({ stripeCustomerId: customer.id, updatedAt: new Date() }).where(eq(schema.billingAccounts.userId, user.id))
    return customer.id as string
}

async function listPrice(plan: PlanKey, interval: BillingInterval) {
    const prices = await adminStripe<{ data: { id: string, product: string }[] }>('GET', 'prices', { lookup_keys: [priceLookupKey(plan, interval)], active: true })
    if (!prices.data[0]) throw createError({ statusCode: 503, statusMessage: 'That plan has no price in Stripe. Run yarn stripe:setup.' })
    return prices.data[0]
}

const NO_CARD = 'They have no card saved yet. Keep them on invoice, or ask them to add a card first.'
const unix = (d: Date) => Math.floor(d.getTime() / 1000)
const planLine = (sub: Record<string, any>) => ((sub.items?.data ?? []) as Record<string, any>[])
    .find(i => /^slate_(starter|business|studio)_/.test(i.price?.lookup_key ?? '') || i.price?.metadata?.slate_plan)

async function loadAccount(userId: string) {
    return (await useDb().query.billingAccounts.findFirst({ where: eq(schema.billingAccounts.userId, userId) }))!
}
async function saveAccount(userId: string, values: Partial<typeof schema.billingAccounts.$inferInsert>) {
    await useDb().update(schema.billingAccounts).set({ ...values, updatedAt: new Date() }).where(eq(schema.billingAccounts.userId, userId))
}
async function archivePrice(priceId: string | null) {
    if (priceId) await adminStripe('POST', `prices/${priceId}`, { active: false }).catch(() => {})
}

/**
 * Sets the plan for whoever pays for a site (Admin → Billing): the features, their price (0 = free), monthly or yearly,
 * and card or invoice. If Slate covered the site, its first owner who isn't an admin becomes the payer.
 *  - free: applies at once, with no subscription (any running one ends now)
 *  - card, nothing running: waits for them to add their card from Billing (outcome 'waiting')
 *  - invoice, nothing running: a send_invoice subscription starts now, first invoice on the first payment date
 *  - something running: the new price from the next payment or straight away (the difference invoiced now)
 */
export async function setClientPlan(site: Site, input: PlanInput) {
    const who = await billableUser(site)
    if (!who) throw createError({ statusCode: 400, statusMessage: 'Only platform admins own this site, and admins are never billed. Invite the client as an owner first.' })
    const db = useDb()
    if (!who.isPayer) {
        await db.update(schema.sites).set({ billingUserId: who.user.id, updatedAt: new Date() }).where(eq(schema.sites.id, site.id))
        await startTrial(who.user.id)
    }
    const customer = await ensureCustomer(who.user)
    let account = await loadAccount(who.user.id)
    // A record that only held a Stripe customer counts as Slate covering the site; give it a trial so the site stays up
    if (!account.trialEndsAt && !account.status && !account.stripeSubscriptionId && !account.freePlan) {
        await saveAccount(who.user.id, { trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 86400000) })
        account = await loadAccount(who.user.id)
    }
    const wasFree = account.freePlan
    const wasExpired = accountStatus(account, false) === 'expired'
    const running = account.stripeSubscriptionId && !account.freePlan && !wasExpired ? account.stripeSubscriptionId : null

    // Check everything Stripe would refuse (or we shouldn't do) before changing anything
    const sub = running ? await adminStripe('GET', `subscriptions/${running}`) : null
    const line = sub ? planLine(sub) : null
    if (sub && !line) throw createError({ statusCode: 400, statusMessage: 'Their subscription in Stripe has no Slate plan on it. Sort it out in Stripe first.' })
    if (sub && line && input.amount > 0) {
        const current = line.price?.recurring?.interval
        if (current !== input.interval && input.when === 'next') throw createError({ statusCode: 400, statusMessage: 'Changing how often they pay starts a new period today. Pick "Straight away".' })
        // Stripe applies a price's features as soon as it's on the subscription, so new features can't wait
        if (accountPlan(account) !== input.plan && input.when === 'next') throw createError({ statusCode: 400, statusMessage: 'New features apply straight away. Pick "Straight away".' })
        if (current !== input.interval && (sub.items?.data ?? []).length > 1) throw createError({ statusCode: 400, statusMessage: `They pay ${current}ly with extras on the same bill, so the price must be ${current}ly too.` })
        if (input.collection === 'card' && sub.collection_method !== 'charge_automatically') {
            const c = await adminStripe('GET', `customers/${customer}`)
            if (!sub.default_payment_method && !c.invoice_settings?.default_payment_method) throw createError({ statusCode: 400, statusMessage: NO_CARD })
        }
    }

    // A checkout page they opened for the old plan must not start it now
    await expireOpenCheckouts(customer)
    // A subscription that's stopped (unpaid, incomplete, paused) or is being replaced by a free plan ends first,
    // so there's never a second one billing alongside
    const stopped = account.stripeSubscriptionId && !account.freePlan && (!running || input.amount === 0) ? account.stripeSubscriptionId : null
    if (stopped) {
        const ended = await adminStripe('DELETE', `subscriptions/${stopped}`).catch(() => null)
        if (ended) await syncSubscription(ended)
        await saveAccount(who.user.id, { stripeSubscriptionId: null })
        account = await loadAccount(who.user.id)
    }
    let outcome: 'waiting' | 'started' | 'free' | 'changed'

    if (input.amount === 0) {
        await archivePrice(account.customPriceId)
        await saveAccount(who.user.id, {
            ...NO_AGREED_PLAN, freePlan: true, customPlan: input.plan, customAmount: 0, plan: input.plan, interval: null,
            stripeSubscriptionId: null, status: null, cancelAtPeriodEnd: false, currentPeriodEnd: null
        })
        outcome = 'free'
    } else {
        const base = await listPrice(input.plan, input.interval)
        const price = await adminStripe('POST', 'prices', {
            product: base.product, unit_amount: input.amount, currency: 'gbp', recurring: { interval: input.interval },
            nickname: `Price for ${who.user.email}`, metadata: { slate_plan: input.plan, slate_special: '1', userId: who.user.id }
        })
        const agreed = {
            freePlan: false, customPriceId: price.id, customPlan: input.plan, customInterval: input.interval, customAmount: input.amount,
            collection: input.collection, daysUntilDue: input.collection === 'invoice' ? input.daysUntilDue : null, firstPaymentAt: input.firstPaymentAt,
            // A free plan that this replaces leaves its features behind until the new plan starts
            ...(wasFree ? { plan: null, cancelAtPeriodEnd: false, currentPeriodEnd: null } : {})
        }
        const oldPrice = account.customPriceId
        if (sub && line) {
            // One call, so the price and how they pay change together or not at all; saved here only once Stripe agrees
            const updated = await adminStripe('POST', `subscriptions/${sub.id}`, {
                items: [{ id: line.id, price: price.id }],
                proration_behavior: input.when === 'now' ? 'always_invoice' : 'none',
                collection_method: input.collection === 'invoice' ? 'send_invoice' : 'charge_automatically',
                days_until_due: input.collection === 'invoice' ? input.daysUntilDue : undefined
            })
            await saveAccount(who.user.id, agreed)
            await syncSubscription(updated)
            await syncExtraSites(who.user.id)
            outcome = 'changed'
        } else if (input.collection === 'invoice') {
            await saveAccount(who.user.id, agreed)
            const created = await adminStripe('POST', 'subscriptions', {
                customer, items: [{ price: price.id }], collection_method: 'send_invoice', days_until_due: input.daysUntilDue,
                trial_end: input.firstPaymentAt ? unix(input.firstPaymentAt) : undefined, metadata: { userId: who.user.id }
            })
            // Starting today: Stripe holds the first invoice as a draft for about an hour. Finalise it now so it's sent
            // (and shows in their Billing page) straight away.
            const first = typeof created.latest_invoice === 'string' ? created.latest_invoice : created.latest_invoice?.id
            if (!input.firstPaymentAt && first) await adminStripe('POST', `invoices/${first}/finalize`).catch(err => console.error('[billing] first invoice finalise failed', err))
            await syncSubscription(created)
            outcome = 'started'
        } else {
            await saveAccount(who.user.id, agreed)
            // Their site stays up until the first payment date while they add their card. Coming off a free plan, a
            // paused account or a site Slate covered, they get the usual trial length, so the site never pauses at once.
            const needsTime = wasFree || wasExpired || !who.isPayer
            const until = input.firstPaymentAt ?? (needsTime ? new Date(Date.now() + TRIAL_DAYS * 86400000) : null)
            const fresh = await loadAccount(who.user.id)
            if (until && (!fresh.trialEndsAt || fresh.trialEndsAt < until)) await saveAccount(who.user.id, { trialEndsAt: until })
            outcome = 'waiting'
        }
        if (oldPrice !== price.id) await archivePrice(oldPrice)
    }
    if (input.email) await sendPlanEmail(who.user, site, outcome, input).catch(err => console.error('[billing] plan email failed', err))
    return { user: who.user, outcome }
}

/** Closes any Stripe Checkout page the customer still has open, so an old plan can't be started from it. */
async function expireOpenCheckouts(customer: string) {
    const open = await adminStripe<{ data: { id: string }[] }>('GET', 'checkout/sessions', { customer, status: 'open', limit: 20 }).catch(() => ({ data: [] }))
    for (const s of open.data) await adminStripe('POST', `checkout/sessions/${s.id}/expire`).catch(() => {})
}

/** Ends a client's plan: now, or at the end of the period they've paid for (a free plan: in 14 days). */
export async function endClientPlan(userId: string, when: 'now' | 'period') {
    const account = await loadAccount(userId)
    if (!account) throw createError({ statusCode: 400, statusMessage: 'They have no plan to end.' })
    if (account.freePlan) {
        if (when === 'now') await saveAccount(userId, { ...NO_AGREED_PLAN, plan: null, status: null, trialEndsAt: new Date(0), cancelAtPeriodEnd: false, currentPeriodEnd: null })
        else await saveAccount(userId, { cancelAtPeriodEnd: true, currentPeriodEnd: new Date(Date.now() + FREE_PLAN_NOTICE_DAYS * 86400000) })
    } else if (account.stripeSubscriptionId) {
        const sub = when === 'now'
            ? await adminStripe('DELETE', `subscriptions/${account.stripeSubscriptionId}`)
            : await adminStripe('POST', `subscriptions/${account.stripeSubscriptionId}`, { cancel_at_period_end: true })
        await syncSubscription(sub)
    } else if (account.customPriceId) {
        // A card plan they never started: withdraw it, and close any checkout page they have open for it
        if (account.stripeCustomerId) await expireOpenCheckouts(account.stripeCustomerId)
        await archivePrice(account.customPriceId)
        await saveAccount(userId, NO_AGREED_PLAN)
    } else {
        throw createError({ statusCode: 400, statusMessage: 'They have no plan to end.' })
    }
    return await loadAccount(userId)
}

/** Undoes a cancel before the end date. Also marks their latest cancellation as undone. */
export async function keepClientPlan(userId: string) {
    const account = await loadAccount(userId)
    if (!account?.cancelAtPeriodEnd) return account
    if (account.freePlan) await saveAccount(userId, { cancelAtPeriodEnd: false, currentPeriodEnd: null })
    else if (account.stripeSubscriptionId) await syncSubscription(await adminStripe('POST', `subscriptions/${account.stripeSubscriptionId}`, { cancel_at_period_end: false }))
    const db = useDb()
    const open = await db.query.billingCancellations.findFirst({
        where: and(eq(schema.billingCancellations.userId, userId), isNull(schema.billingCancellations.undoneAt)),
        orderBy: desc(schema.billingCancellations.createdAt)
    })
    if (open) await db.update(schema.billingCancellations).set({ undoneAt: new Date() }).where(eq(schema.billingCancellations.id, open.id))
    return await loadAccount(userId)
}

export function toAdminInvoice(r: typeof schema.customInvoices.$inferSelect) {
    return { id: r.id, siteId: r.siteId, number: r.number, description: r.description, total: r.total, status: r.status, hostedUrl: r.hostedUrl, pdfUrl: r.pdfUrl, dueAt: r.dueAt?.toISOString() ?? null, createdAt: r.createdAt.toISOString() }
}

/** Re-reads invoices that could still change (open ones) from Stripe. */
export async function refreshInvoices(rows: (typeof schema.customInvoices.$inferSelect)[]) {
    const open = rows.filter(r => r.status === 'open').slice(0, 20)
    await Promise.all(open.map(async (r) => {
        const inv = await stripe('GET', `invoices/${r.stripeInvoiceId}`).catch(() => null)
        if (inv && inv.status !== r.status) {
            r.status = inv.status
            await useDb().update(schema.customInvoices).set({ status: inv.status }).where(eq(schema.customInvoices.id, r.id))
        }
    }))
    return rows
}

export async function customInvoicesFor(siteIds?: string[]) {
    const db = useDb()
    const q = db.select().from(schema.customInvoices)
    const rows = siteIds ? await q.where(inArray(schema.customInvoices.siteId, siteIds)) : await q
    return (await refreshInvoices(rows.sort((a, b) => +b.createdAt - +a.createdAt))).map(toAdminInvoice)
}

export function toDiscount(p: Record<string, any>) {
    const c = p.coupon ?? {}
    return {
        id: p.id as string,
        code: p.code as string,
        active: !!p.active,
        used: p.times_redeemed ?? 0,
        maxUses: p.max_redemptions ?? null,
        expiresAt: p.expires_at ? new Date(p.expires_at * 1000).toISOString() : null,
        percentOff: c.percent_off ?? null,
        amountOff: c.amount_off ?? null,
        duration: c.duration as 'once' | 'forever' | 'repeating',
        months: c.duration_in_months ?? null
    }
}

/** The site named in an admin billing route, which must have a client paying for it. */
export async function adminBillingSite(event: H3Event) {
    const id = String(getRouterParam(event, 'siteId'))
    const site = isUuid(id) ? await useDb().query.sites.findFirst({ where: eq(schema.sites.id, id) }) : null
    if (!site || site.deletedAt) throw createError({ statusCode: 404, statusMessage: 'Site not found' })
    const who = await billableUser(site)
    if (!who?.isPayer) throw createError({ statusCode: 400, statusMessage: 'Nobody pays for this site yet, so there’s no plan to change.' })
    return site
}

/** A client's cancellations, newest first, for Admin → Billing. */
export async function cancellationsFor(where?: SQL) {
    const rows = await useDb().select({
        id: schema.billingCancellations.id, siteId: schema.billingCancellations.siteId, siteName: schema.sites.name,
        name: schema.user.name, email: schema.user.email, reason: schema.billingCancellations.reason, comment: schema.billingCancellations.comment,
        keptBy: schema.billingCancellations.keptBy, endsAt: schema.billingCancellations.endsAt, undoneAt: schema.billingCancellations.undoneAt,
        createdAt: schema.billingCancellations.createdAt
    }).from(schema.billingCancellations)
        .innerJoin(schema.user, eq(schema.user.id, schema.billingCancellations.userId))
        .leftJoin(schema.sites, eq(schema.sites.id, schema.billingCancellations.siteId))
        .where(where).orderBy(desc(schema.billingCancellations.createdAt)).limit(30)
    return rows.map(r => ({ ...r, reasonLabel: CANCEL_REASONS.find(c => c.key === r.reason)?.label ?? r.reason, endsAt: r.endsAt?.toISOString() ?? null, undoneAt: r.undoneAt?.toISOString() ?? null, createdAt: r.createdAt.toISOString() }))
}
