import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { cleanUp, makeAdmin, newAccount, sql } from './helpers'

// The client's side of a plan Slate sets up: setting up payments, cancelling with a reason, keeping it.
// Needs the dev server started with NUXT_STRIPE_SECRET_KEY set to a Stripe test key.
const KEY = process.env.STRIPE_SECRET_KEY ?? ''
if (KEY && !KEY.startsWith('sk_test_')) throw new Error('Billing tests only run with a Stripe test key')
async function stripeGet(path: string) {
    const r = await fetch(`https://api.stripe.com/v1/${path}`, { headers: { authorization: `Bearer ${KEY}`, 'stripe-version': '2024-06-20' } })
    return await r.json() as Record<string, any>
}
type Account = Awaited<ReturnType<typeof newAccount>>
const dayAhead = (n: number) => new Date(Date.now() + n * 86400000).toLocaleDateString('en-CA', { timeZone: 'Europe/London' })

let admin: Account
const customers = new Set<string>()
beforeAll(async () => {
    admin = await newAccount('cbill-admin')
    await makeAdmin(admin.userId)
})
afterAll(async () => {
    for (const c of customers) await fetch(`https://api.stripe.com/v1/customers/${c}`, { method: 'DELETE', headers: { authorization: `Bearer ${KEY}` } }).catch(() => {})
    await cleanUp()
})
async function setPlan(c: Account, body: Record<string, unknown>) {
    const r = await admin.client.req('PUT', `/api/admin/billing/sites/${c.siteId}/plan`, { email: false, ...body })
    expect(r.status, r.text).toBe(200)
    const [a] = await sql`select stripe_customer_id from billing_accounts where user_id = ${c.userId}`
    if (a?.stripe_customer_id) customers.add(a.stripe_customer_id)
}
const billingOf = async (c: Account) => (await c.client.req('GET', `/api/sites/${c.siteId}/billing`)).json.billing
const cancel = (c: Account, body: Record<string, unknown>) => c.client.req('POST', `/api/sites/${c.siteId}/billing/cancel`, body)

describe('setting up payments', () => {
    it('needs a plan from Slate first', async () => {
        const c = await newAccount('cbill-noplan')
        const r = await c.client.req('POST', `/api/sites/${c.siteId}/billing/checkout`, {})
        expect(r.status).toBe(400)
        expect(r.json.statusMessage).toBe('Slate will set up your plan with you. Get in touch if you’d like to start.')
    })

    it('opens Stripe Checkout at the price Slate set', async () => {
        const c = await newAccount('cbill-checkout')
        await setPlan(c, { interval: 'month', amount: 2500, firstPaymentAt: dayAhead(10) })
        const r = await c.client.req('POST', `/api/sites/${c.siteId}/billing/checkout`, {})
        expect(r.status, r.text).toBe(200)
        expect(r.json.url).toMatch(/^https:\/\/checkout\.stripe\.com\//)
        const id = /cs_test_[A-Za-z0-9]+/.exec(r.json.url)![0]
        const session = await stripeGet(`checkout/sessions/${id}?expand[]=line_items`)
        expect(session.mode).toBe('subscription')
        expect(session.line_items.data[0].price.unit_amount).toBe(2500)
        // Nothing is taken today: the first payment is 10 days away
        expect(session.amount_total).toBe(0)
        const [a] = await sql`select custom_price_id from billing_accounts where user_id = ${c.userId}`
        expect(session.line_items.data[0].price.id).toBe(a!.custom_price_id)
    })

    it('takes nothing before the first payment date, even when it is under 2 days away', async () => {
        const c = await newAccount('cbill-soon')
        await setPlan(c, { interval: 'month', amount: 1200, firstPaymentAt: dayAhead(1) })
        const r = await c.client.req('POST', `/api/sites/${c.siteId}/billing/checkout`, {})
        expect(r.status, r.text).toBe(200)
        const session = await stripeGet(`checkout/sessions/${/cs_test_[A-Za-z0-9]+/.exec(r.json.url)![0]}`)
        expect(session.amount_total).toBe(0)
    })
})

describe('cancelling', () => {
    it('asks for a reason', async () => {
        const c = await newAccount('cbill-reason')
        await setPlan(c, { interval: 'month', amount: 0 })
        const r = await cancel(c, { reason: 'nope' })
        expect(r.status).toBe(400)
        expect(r.json.statusMessage).toBe('Pick a reason')
    })

    it('a free plan ends 14 days later, pauses after that, and can be kept before then', async () => {
        const c = await newAccount('cbill-free')
        await setPlan(c, { interval: 'month', amount: 0 })
        const r = await cancel(c, { reason: 'price', comment: 'Too dear', keptBy: 'A lower price' })
        expect(r.status, r.text).toBe(200)
        expect(Math.abs(Date.parse(r.json.endsAt) - (Date.now() + 14 * 86400000))).toBeLessThan(60_000)
        let b = await billingOf(c)
        expect(b.status).toBe('active')
        expect(b.cancelAtPeriodEnd).toBe(true)
        const rows = await sql`select reason, comment, kept_by, undone_at from billing_cancellations where user_id = ${c.userId}`
        expect(rows).toHaveLength(1)
        expect(rows[0]).toMatchObject({ reason: 'price', comment: 'Too dear', kept_by: 'A lower price', undone_at: null })

        // A second cancel adds nothing
        const again = await cancel(c, { reason: 'other' })
        expect(again.json.endsAt).toBe(r.json.endsAt)
        expect(await sql`select id from billing_cancellations where user_id = ${c.userId}`).toHaveLength(1)

        // Keep it
        expect((await c.client.req('POST', `/api/sites/${c.siteId}/billing/keep`)).status).toBe(200)
        b = await billingOf(c)
        expect(b.cancelAtPeriodEnd).toBe(false)
        expect((await sql`select undone_at from billing_cancellations where user_id = ${c.userId}`)[0]!.undone_at).not.toBe(null)

        // Cancel again and let the date pass: the site is paused
        await cancel(c, { reason: 'usage' })
        await sql`update billing_accounts set current_period_end = now() - interval '1 minute' where user_id = ${c.userId}`
        expect((await billingOf(c)).status).toBe('expired')
    })

    it('a paid plan ends at the end of its period', async () => {
        const c = await newAccount('cbill-paid')
        await setPlan(c, { interval: 'month', amount: 1000, collection: 'invoice', firstPaymentAt: dayAhead(5) })
        const r = await cancel(c, { reason: 'switching' })
        expect(r.status, r.text).toBe(200)
        const [a] = await sql`select stripe_subscription_id from billing_accounts where user_id = ${c.userId}`
        const sub = await stripeGet(`subscriptions/${a!.stripe_subscription_id}`)
        expect(sub.cancel_at_period_end).toBe(true)
        expect(new Date(r.json.endsAt).getTime()).toBe(sub.current_period_end * 1000)
        expect((await billingOf(c)).status).toBe('active')
    })

    it('is only for the person who pays', async () => {
        const c = await newAccount('cbill-owner')
        await setPlan(c, { interval: 'month', amount: 0 })
        const editor = await newAccount('cbill-editor')
        const coOwner = await newAccount('cbill-coowner')
        await sql`insert into site_members (site_id, user_id, role) values (${c.siteId}, ${editor.userId}, 'editor'), (${c.siteId}, ${coOwner.userId}, 'owner')`
        expect((await editor.client.req('POST', `/api/sites/${c.siteId}/billing/cancel`, { reason: 'price' })).status).toBe(403)
        const r = await coOwner.client.req('POST', `/api/sites/${c.siteId}/billing/cancel`, { reason: 'price' })
        expect(r.status).toBe(403)
        expect(r.json.statusMessage).toBe('Only the person who pays for this site can do this')
    })
})

describe('an admin looking at a client’s Billing page', () => {
    it('sees exactly what the client sees, and says whose page it is', async () => {
        const c = await newAccount('cbill-seen')
        await setPlan(c, { interval: 'month', amount: 2500, collection: 'invoice', daysUntilDue: 14 })
        await admin.client.req('PUT', `/api/admin/clients/${c.siteId}/included`, { included: { pagesPerSite: 33 } })
        const theirs = (await c.client.req('GET', `/api/sites/${c.siteId}/billing`)).json
        const seen = (await admin.client.req('GET', `/api/sites/${c.siteId}/billing`)).json
        expect(theirs.billing.viewingAs).toBeUndefined()
        expect(seen.billing.viewingAs.name).toBe(`Test cbill-seen`)
        expect(seen.billing.youPay).toBe(true)
        expect(seen.billing.limits.pagesPerSite).toBe(33)
        expect(seen.billing.agreed).toEqual(theirs.billing.agreed)
        expect(seen.invoices.length).toBe(theirs.invoices.length)
        expect(seen.invoices[0]?.description).toBe('Website, monthly')
    })

    it('can’t press their buttons', async () => {
        const c = await newAccount('cbill-buttons')
        await setPlan(c, { interval: 'month', amount: 2500 })
        expect((await admin.client.req('POST', `/api/sites/${c.siteId}/billing/checkout`, {})).status).toBe(403)
        expect((await admin.client.req('POST', `/api/sites/${c.siteId}/billing/cancel`, { reason: 'price' })).status).toBe(403)
    })
})
