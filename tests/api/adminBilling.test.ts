import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { cleanUp, makeAdmin, newAccount, sql } from './helpers'

// Admin → Billing sets each client's plan. These talk to Stripe's test mode (STRIPE_SECRET_KEY in .env must be sk_test_).
const KEY = process.env.STRIPE_SECRET_KEY ?? ''
if (KEY && !KEY.startsWith('sk_test_')) throw new Error('Billing tests only run with a Stripe test key')
async function stripeGet(path: string) {
    const r = await fetch(`https://api.stripe.com/v1/${path}`, { headers: { authorization: `Bearer ${KEY}`, 'stripe-version': '2024-06-20' } })
    return await r.json() as Record<string, any>
}
async function stripePost(path: string, body: Record<string, string>) {
    const r = await fetch(`https://api.stripe.com/v1/${path}`, { method: 'POST', headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/x-www-form-urlencoded', 'stripe-version': '2024-06-20' }, body: new URLSearchParams(body) })
    return await r.json() as Record<string, any>
}
async function account(userId: string) {
    return (await sql`select * from billing_accounts where user_id = ${userId}`)[0] as Record<string, any>
}
const dayAhead = (n: number) => new Date(Date.now() + n * 86400000).toLocaleDateString('en-CA', { timeZone: 'Europe/London' })

let admin: Awaited<ReturnType<typeof newAccount>>
const customers: string[] = []
beforeAll(async () => {
    admin = await newAccount('bill-admin')
    await makeAdmin(admin.userId)
})
afterAll(async () => {
    for (const c of customers) await fetch(`https://api.stripe.com/v1/customers/${c}`, { method: 'DELETE', headers: { authorization: `Bearer ${KEY}` } }).catch(() => {})
    await cleanUp()
})
async function setPlan(siteId: string, body: Record<string, unknown>) {
    const r = await admin.client.req('PUT', `/api/admin/billing/sites/${siteId}/plan`, { email: false, ...body })
    const acc = (await sql`select ba.stripe_customer_id from billing_accounts ba join sites s on s.billing_user_id = ba.user_id where s.id = ${siteId}`)[0]
    if (acc?.stripe_customer_id && !customers.includes(acc.stripe_customer_id)) customers.push(acc.stripe_customer_id)
    return r
}
const billingOf = async (c: Awaited<ReturnType<typeof newAccount>>) => (await c.client.req('GET', `/api/sites/${c.siteId}/billing`)).json.billing

describe('Admin → Billing: a client’s plan', () => {
    it('is only for platform admins', async () => {
        const c = await newAccount('bill-nonadmin')
        expect((await c.client.req('PUT', `/api/admin/billing/sites/${c.siteId}/plan`, { plan: 'starter', interval: 'month', amount: 0 })).status).toBe(404)
        expect((await c.client.req('POST', `/api/admin/billing/sites/${c.siteId}/end`, { when: 'now' })).status).toBe(404)
        expect((await c.client.req('GET', '/api/admin/billing/attention')).status).toBe(404)
    })

    it('a free plan applies at once', async () => {
        const c = await newAccount('bill-free')
        const r = await setPlan(c.siteId, { plan: 'business', interval: 'month', amount: 0 })
        expect(r.status).toBe(200)
        expect(r.json.outcome).toBe('free')
        const b = await billingOf(c)
        expect(b.status).toBe('active')
        expect(b.plan).toBe('business')
        expect(b.agreed.free).toBe(true)
        expect(b.limits.pagesPerSite).toBe(20)
    })

    describe('an invoice plan', () => {
        let c: Awaited<ReturnType<typeof newAccount>>
        let subId = ''
        it('starts a send_invoice subscription from the first payment date', async () => {
            c = await newAccount('bill-invoice')
            const r = await setPlan(c.siteId, { plan: 'starter', interval: 'year', amount: 9900, collection: 'invoice', daysUntilDue: 30, firstPaymentAt: dayAhead(10) })
            expect(r.status, r.text).toBe(200)
            expect(r.json.outcome).toBe('started')
            subId = (await account(c.userId)).stripe_subscription_id
            const sub = await stripeGet(`subscriptions/${subId}`)
            expect(sub.collection_method).toBe('send_invoice')
            expect(sub.days_until_due).toBe(30)
            expect(new Date(sub.trial_end * 1000).toLocaleDateString('en-CA', { timeZone: 'Europe/London' })).toBe(dayAhead(10))
            expect(sub.items.data[0].price.unit_amount).toBe(9900)
            expect(sub.items.data[0].price.recurring.interval).toBe('year')
            const b = await billingOf(c)
            expect(b.status).toBe('active')
            expect(b.waitingForCard).toBe(false)
        })

        it('refuses a new period “from the next payment”', async () => {
            const r = await setPlan(c.siteId, { plan: 'starter', interval: 'month', amount: 900, collection: 'invoice', when: 'next' })
            expect(r.status).toBe(400)
            expect(r.json.statusMessage).toBe('Changing how often they pay starts a new period today. Pick "Straight away".')
            expect((await stripeGet(`subscriptions/${subId}`)).items.data[0].price.unit_amount).toBe(9900)
        })

        it('refuses card when they have no card saved', async () => {
            const r = await setPlan(c.siteId, { plan: 'starter', interval: 'year', amount: 9900, collection: 'card' })
            expect(r.status).toBe(400)
            expect(r.json.statusMessage).toBe('They have no card saved yet. Keep them on invoice, or ask them to add a card first.')
            expect((await stripeGet(`subscriptions/${subId}`)).collection_method).toBe('send_invoice')
        })

        it('can end at the period end, then be kept', async () => {
            expect((await admin.client.req('POST', `/api/admin/billing/sites/${c.siteId}/end`, { when: 'period' })).status).toBe(200)
            expect((await billingOf(c)).cancelAtPeriodEnd).toBe(true)
            expect((await admin.client.req('POST', `/api/admin/billing/sites/${c.siteId}/keep`)).status).toBe(200)
            expect((await billingOf(c)).cancelAtPeriodEnd).toBe(false)
        })

        it('ending now clears the plan', async () => {
            expect((await admin.client.req('POST', `/api/admin/billing/sites/${c.siteId}/end`, { when: 'now' })).status).toBe(200)
            const b = await billingOf(c)
            expect(b.status).toBe('expired')
            expect(b.agreed).toBe(null)
            expect(b.waitingForCard).toBe(false)
        })
    })

    it('an invoice plan with no start date sends its first invoice straight away', async () => {
        const c = await newAccount('bill-invoice-now')
        const r = await setPlan(c.siteId, { plan: 'starter', interval: 'month', amount: 1500, collection: 'invoice', daysUntilDue: 14 })
        expect(r.json.outcome).toBe('started')
        const sub = await stripeGet(`subscriptions/${(await account(c.userId)).stripe_subscription_id}?expand[]=latest_invoice`)
        expect(sub.latest_invoice.status).toBe('open')
        expect(sub.latest_invoice.total).toBe(1500)
        const page = (await c.client.req('GET', `/api/sites/${c.siteId}/billing`)).json
        expect(page.invoices.map((i: { status: string }) => i.status)).toEqual(['open'])
    })

    it('a card plan waits for the card', async () => {
        const c = await newAccount('bill-card')
        const r = await setPlan(c.siteId, { plan: 'business', interval: 'month', amount: 2500 })
        expect(r.status, r.text).toBe(200)
        expect(r.json.outcome).toBe('waiting')
        const b = await billingOf(c)
        expect(b.waitingForCard).toBe(true)
        expect(b.agreed.amount).toBe(2500)
    })

    it('changing a waiting plan closes any Stripe checkout page the client has open', async () => {
        const c = await newAccount('bill-stale-session')
        await setPlan(c.siteId, { plan: 'business', interval: 'month', amount: 2500 })
        const open = await c.client.req('POST', `/api/sites/${c.siteId}/billing/checkout`, {})
        const id = /cs_test_[A-Za-z0-9]+/.exec(open.json.url)![0]
        await setPlan(c.siteId, { plan: 'business', interval: 'month', amount: 3000 })
        expect((await stripeGet(`checkout/sessions/${id}`)).status).toBe('expired')
    })

    it('a subscription at a price Slate didn’t set is cancelled, not taken on', async () => {
        const c = await newAccount('bill-stray-sub')
        await setPlan(c.siteId, { plan: 'business', interval: 'month', amount: 2500 })
        const acc = await account(c.userId)
        const price = await stripePost('prices', { product: (await stripeGet(`prices/${acc.custom_price_id}`)).product, unit_amount: '999', currency: 'gbp', 'recurring[interval]': 'month', 'metadata[slate_plan]': 'business' })
        await stripePost(`customers/${acc.stripe_customer_id}`, { 'invoice_settings[default_payment_method]': (await stripePost('payment_methods/pm_card_visa/attach', { customer: acc.stripe_customer_id })).id })
        const stray = await stripePost('subscriptions', { customer: acc.stripe_customer_id, 'items[0][price]': price.id, 'metadata[userId]': c.userId })
        await c.client.req('POST', `/api/sites/${c.siteId}/billing/sync`)
        expect((await stripeGet(`subscriptions/${stray.id}`)).status).toBe('canceled')
        const b = await billingOf(c)
        expect(b.waitingForCard).toBe(true)
        expect(b.agreed.amount).toBe(2500)
    })

    it('a card plan for someone whose trial has run out keeps their site up while they add a card', async () => {
        const c = await newAccount('bill-expired-trial')
        await sql`update billing_accounts set trial_ends_at = now() - interval '3 days' where user_id = ${c.userId}`
        expect((await billingOf(c)).status).toBe('expired')
        await setPlan(c.siteId, { plan: 'starter', interval: 'month', amount: 1000 })
        expect((await billingOf(c)).status).toBe('trial')
    })

    it('a subscription that stopped being paid is replaced, not doubled', async () => {
        const c = await newAccount('bill-unpaid')
        await setPlan(c.siteId, { plan: 'starter', interval: 'month', amount: 1000, collection: 'invoice', firstPaymentAt: dayAhead(5) })
        const old = (await account(c.userId)).stripe_subscription_id
        await sql`update billing_accounts set status = 'unpaid', trial_ends_at = now() - interval '1 day' where user_id = ${c.userId}`
        const r = await setPlan(c.siteId, { plan: 'starter', interval: 'month', amount: 800, collection: 'invoice', firstPaymentAt: dayAhead(5) })
        expect(r.status, r.text).toBe(200)
        expect((await stripeGet(`subscriptions/${old}`)).status).toBe('canceled')
        expect((await account(c.userId)).stripe_subscription_id).not.toBe(old)
    })

    it('changing the features applies straight away, not from the next payment', async () => {
        const c = await newAccount('bill-features-next')
        await setPlan(c.siteId, { plan: 'starter', interval: 'month', amount: 1000, collection: 'invoice', firstPaymentAt: dayAhead(5) })
        const r = await setPlan(c.siteId, { plan: 'business', interval: 'month', amount: 1000, collection: 'invoice', when: 'next' })
        expect(r.status).toBe(400)
        expect(r.json.statusMessage).toBe('New features apply straight away. Pick "Straight away".')
        expect((await billingOf(c)).plan).toBe('starter')
    })

    it('moves a running invoice plan to card once they have a card, price and all in one go', async () => {
        const c = await newAccount('bill-to-card')
        await setPlan(c.siteId, { plan: 'starter', interval: 'month', amount: 1000, collection: 'invoice', firstPaymentAt: dayAhead(5) })
        const acc = await account(c.userId)
        await stripePost('payment_methods/pm_card_visa/attach', { customer: acc.stripe_customer_id })
        const pm = (await stripeGet(`customers/${acc.stripe_customer_id}/payment_methods`)).data[0].id
        await stripePost(`customers/${acc.stripe_customer_id}`, { 'invoice_settings[default_payment_method]': pm })
        const r = await setPlan(c.siteId, { plan: 'starter', interval: 'month', amount: 1200, collection: 'card', when: 'next' })
        expect(r.status, r.text).toBe(200)
        const sub = await stripeGet(`subscriptions/${acc.stripe_subscription_id}`)
        expect(sub.collection_method).toBe('charge_automatically')
        expect(sub.items.data[0].price.unit_amount).toBe(1200)
        expect((await billingOf(c)).agreed.collection).toBe('card')
    })

    it('lists trials ending soon and cancellations for admins', async () => {
        const r = await admin.client.req('GET', '/api/admin/billing/attention')
        expect(r.status).toBe(200)
        expect(Array.isArray(r.json.trials)).toBe(true)
        expect(Array.isArray(r.json.cancellations)).toBe(true)
    })
})
