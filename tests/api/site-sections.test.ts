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
