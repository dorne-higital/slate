import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { cleanUp, makeAdmin, newAccount, sql } from './helpers'

// Admin › Clients: every site, its agreement, what's included and its use. None of this talks to Stripe.
let admin: Awaited<ReturnType<typeof newAccount>>
let originalDefaults: unknown = null
beforeAll(async () => {
    admin = await newAccount('clients-admin')
    await makeAdmin(admin.userId)
    originalDefaults = (await sql`select value from platform_settings where key = 'defaultIncluded'`)[0]?.value ?? null
})
afterAll(async () => {
    if (originalDefaults) await sql`update platform_settings set value = ${JSON.stringify(originalDefaults)}::jsonb where key = 'defaultIncluded'`
    else await sql`delete from platform_settings where key = 'defaultIncluded'`
    await cleanUp()
})
const billingOf = async (c: Awaited<ReturnType<typeof newAccount>>) => (await c.client.req('GET', `/api/sites/${c.siteId}/billing`)).json.billing

describe('Admin › Clients', () => {
    it('is only for platform admins', async () => {
        const c = await newAccount('clients-nonadmin')
        expect((await c.client.req('GET', '/api/admin/clients')).status).toBe(404)
        expect((await c.client.req('GET', `/api/admin/clients/${c.siteId}`)).status).toBe(404)
        expect((await c.client.req('PUT', `/api/admin/clients/${c.siteId}/included`, { included: { pagesPerSite: 999 } })).status).toBe(404)
        expect((await c.client.req('PUT', `/api/admin/clients/${c.siteId}/notes`, { notes: 'x' })).status).toBe(404)
        expect((await c.client.req('GET', '/api/admin/clients/defaults')).status).toBe(404)
        expect((await c.client.req('PUT', '/api/admin/clients/defaults', { included: { pagesPerSite: 1 } })).status).toBe(404)
    })

    it('lists a new client on trial with the default pages', async () => {
        const c = await newAccount('clients-list')
        const r = await admin.client.req('GET', '/api/admin/clients')
        expect(r.status).toBe(200)
        const row = r.json.rows.find((x: { siteId: string }) => x.siteId === c.siteId)
        expect(row.status).toBe('trial')
        expect(row.client.email).toBe(c.email)
        expect(row.pages.limit).toBe(row.included.pagesPerSite)
        expect(typeof r.json.totals.monthlyPence).toBe('number')
    })

    it('raises what a client gets, and the client sees it', async () => {
        const c = await newAccount('clients-raise')
        const r = await admin.client.req('PUT', `/api/admin/clients/${c.siteId}/included`, { included: { pagesPerSite: 30 } })
        expect(r.status).toBe(200)
        expect(r.json.included.pagesPerSite).toBe(30)
        expect((await billingOf(c)).limits.pagesPerSite).toBe(30)
        const detail = await admin.client.req('GET', `/api/admin/clients/${c.siteId}`)
        expect(detail.status).toBe(200)
        expect(detail.json.included.pagesPerSite).toBe(30)
        expect(detail.json.usage.pages).toBeGreaterThanOrEqual(1)
    })

    it('copies what’s included from another client', async () => {
        const a = await newAccount('clients-copy-a')
        const b = await newAccount('clients-copy-b')
        await admin.client.req('PUT', `/api/admin/clients/${a.siteId}/included`, { included: { formsPerSite: 7, blog: false } })
        const r = await admin.client.req('PUT', `/api/admin/clients/${b.siteId}/included`, { copyFrom: a.siteId })
        expect(r.status).toBe(200)
        expect(r.json.included.formsPerSite).toBe(7)
        expect(r.json.included.blog).toBe(false)
    })

    it('keeps notes about a client', async () => {
        const c = await newAccount('clients-notes')
        expect((await admin.client.req('PUT', `/api/admin/clients/${c.siteId}/notes`, { notes: 'Agreed £40 a month on the phone' })).status).toBe(200)
        expect((await admin.client.req('GET', `/api/admin/clients/${c.siteId}`)).json.notes).toBe('Agreed £40 a month on the phone')
        expect((await admin.client.req('PUT', `/api/admin/clients/${c.siteId}/notes`, { notes: 'x'.repeat(2001) })).status).toBe(400)
    })

    it('changing the defaults changes a trial client', async () => {
        const c = await newAccount('clients-defaults')
        const r = await admin.client.req('PUT', '/api/admin/clients/defaults', { included: { pagesPerSite: 12 } })
        expect(r.status).toBe(200)
        expect((await admin.client.req('GET', '/api/admin/clients/defaults')).json.included.pagesPerSite).toBe(12)
        // The defaults are cached for up to a minute in each server process; the test server reads its own write
        expect((await billingOf(c)).limits.pagesPerSite).toBe(12)
    })

    it('a limit of one form refuses a second, and says to ask', async () => {
        const c = await newAccount('clients-forms')
        await sql`update billing_accounts set free_plan = true, status = null, trial_ends_at = null where user_id = ${c.userId}`
        const forms = Number((await sql`select count(*)::int n from forms where site_id = ${c.siteId}`)[0].n)
        await admin.client.req('PUT', `/api/admin/clients/${c.siteId}/included`, { included: { formsPerSite: Math.max(1, forms) } })
        const r = await c.client.req('POST', `/api/sites/${c.siteId}/forms`, { name: 'Another' })
        expect(r.status).toBe(402)
        expect(r.json.statusMessage).toContain('Ask us for more in Support.')
    })
})
