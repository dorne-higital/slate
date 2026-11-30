import { afterAll, describe, expect, it } from 'vitest'
import { cleanUp, newAccount, sql } from './helpers'

afterAll(cleanUp)

/** Gives a site exactly `n` pages, straight in the database */
async function fillPages(siteId: string, n: number) {
    await sql`delete from pages where site_id = ${siteId}`
    for (let i = 0; i < n; i++) await sql`insert into pages (site_id, title, path, position, status, blocks) values (${siteId}, ${`P${i}`}, ${i ? `/p${i}` : '/'}, ${i}, 'draft', '[]'::jsonb)`
}
const onBusiness = (userId: string) => sql`update billing_accounts set status = 'active', plan = 'business', interval = 'month', trial_ends_at = null where user_id = ${userId}`

describe('extra page packs (Business)', () => {
    it('can’t be bought during the free trial', async () => {
        const ana = await newAccount('packs-trial')
        const r = await ana.client.post(`/api/sites/${ana.siteId}/page-packs`, { change: 1 })
        expect(r.status).toBe(400)
        expect(r.json.statusMessage).toMatch(/Business plan/)
    })

    it('can only be bought by the person who pays', async () => {
        const owner = await newAccount('packs-owner')
        const other = await newAccount('packs-other')
        await sql`insert into site_members (site_id, user_id, role) values (${owner.siteId}, ${other.userId}, 'admin')`
        const r = await other.client.post(`/api/sites/${owner.siteId}/page-packs`, { change: 1 })
        expect(r.status).toBe(403)
    })

    it('raise the page limit by 10 each, and can’t be removed while the pages are in use', async () => {
        const bob = await newAccount('packs-limit')
        await onBusiness(bob.userId)
        await fillPages(bob.siteId, 20)
        const full = await bob.client.post(`/api/sites/${bob.siteId}/pages`, { title: 'One too many' })
        expect(full.status).toBe(402)
        expect(full.json.statusMessage).toMatch(/10 more pages for £5 a month/)

        await sql`update sites set extra_page_packs = 1 where id = ${bob.siteId}`
        expect((await bob.client.post(`/api/sites/${bob.siteId}/pages`, { title: 'Twenty-first' })).status).toBe(200)

        const remove = await bob.client.post(`/api/sites/${bob.siteId}/page-packs`, { change: -1 })
        expect(remove.status).toBe(400)
        expect(remove.json.statusMessage).toMatch(/21 pages/)

        const billing = await bob.client.get(`/api/sites/${bob.siteId}/billing`)
        expect(billing.json.pages).toEqual({ used: 21, packs: 1, limit: 30 })
    })
})
