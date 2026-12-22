import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { cleanUp, makeAdmin, newAccount, sql } from './helpers'

// Admin → Billing sets each client's plan. These talk to Stripe's test mode (STRIPE_SECRET_KEY in .env must be sk_test_).
const KEY = process.env.STRIPE_SECRET_KEY ?? ''
if (KEY && !KEY.startsWith('sk_test_')) throw new Error('Billing tests only run with a Stripe test key')
async function stripeGet(path: string) {
    const r = await fetch(`https://api.stripe.com/v1/${path}`, { headers: { authorization: `Bearer ${KEY}`, 'stripe-version': '2024-06-20' } })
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

    it('lists trials ending soon and cancellations for admins', async () => {
        const r = await admin.client.req('GET', '/api/admin/billing/attention')
        expect(r.status).toBe(200)
        expect(Array.isArray(r.json.trials)).toBe(true)
        expect(Array.isArray(r.json.cancellations)).toBe(true)
    })
})
