import { afterAll, describe, expect, it } from 'vitest'
import { cleanUp, newAccount, sql } from './helpers'

afterAll(cleanUp)

describe('sections in the CMS menu', () => {
    it('can be hidden and shown again by the site’s owner, keeping only known sections', async () => {
        const ana = await newAccount('sections')
        // Made from a layout that isn't the shop one: Food & drink starts hidden
        expect((await ana.client.get('/api/me')).json.sites[0].hiddenSections).toEqual(['food'])

        const r = await ana.client.patch(`/api/sites/${ana.siteId}`, { hiddenSections: ['blog', 'projects', 'pages', 'blog'] })
        expect(r.status).toBe(200)
        expect(r.json.hiddenSections).toEqual(['blog', 'projects'])
        expect((await ana.client.get(`/api/sites/${ana.siteId}`)).json.hiddenSections).toEqual(['blog', 'projects'])
        expect((await ana.client.get('/api/me')).json.sites[0].hiddenSections).toEqual(['blog', 'projects'])

        expect((await ana.client.patch(`/api/sites/${ana.siteId}`, { hiddenSections: [] })).json.hiddenSections).toEqual([])
    })

    it('can’t be changed by an editor', async () => {
        const owner = await newAccount('sections-owner')
        const ed = await newAccount('sections-editor')
        await sql`insert into site_members (site_id, user_id, role) values (${owner.siteId}, ${ed.userId}, 'editor')`
        expect((await ed.client.patch(`/api/sites/${owner.siteId}`, { hiddenSections: ['forms'] })).status).toBe(403)
    })
})

describe('business details', () => {
    it('are saved clean by the site’s admin and reach the public page', async () => {
        const ana = await newAccount('business-details')
        const r = await ana.client.patch(`/api/sites/${ana.siteId}`, { business: { phone: '01925 000000', email: 'Hello@Example.com', address: 'Unit 5\nBewsey Rd', hours: { mon: { open: '9:00', close: '17:00' }, sun: { closed: true }, tue: { open: 'x', close: 'y' } }, hoursNote: 'Call ahead' } })
        expect(r.status).toBe(200)
        expect(r.json.business).toEqual({ phone: '01925 000000', email: 'hello@example.com', address: 'Unit 5\nBewsey Rd', hours: { mon: { open: '09:00', close: '17:00' }, sun: { closed: true } }, hoursNote: 'Call ahead' })
        const site = (await ana.client.get(`/api/sites/${ana.siteId}`)).json
        expect(site.business.phone).toBe('01925 000000')
        const host = new URL(process.env.TEST_BASE_URL ?? 'http://localhost:3001').host
        const { Client } = await import('./helpers')
        const page = (await new Client(`${site.slug}.${host}`).get('/api/public/page?path=/')).json
        expect(page.site.business.hours.mon).toEqual({ open: '09:00', close: '17:00' })
    })
})

describe('footer', () => {
    it('says “Powered by Slate CMS” on every site, linking to Slate', async () => {
        const ana = await newAccount('powered-by')
        const site = (await ana.client.get(`/api/sites/${ana.siteId}`)).json
        const host = new URL(process.env.TEST_BASE_URL ?? 'http://localhost:3001').host
        const { Client } = await import('./helpers')
        const pages = (await ana.client.get(`/api/sites/${ana.siteId}/pages`)).json
        await ana.client.post(`/api/sites/${ana.siteId}/pages/${pages.find((p: { path: string }) => p.path === '/').id}/publish`)
        const html = (await new Client(`${site.slug}.${host}`).get('/')).text
        expect(html).toContain('Powered by Slate CMS')
        expect(html).toContain('https://slatecms.co.uk/?ref=footer')
    })
})
