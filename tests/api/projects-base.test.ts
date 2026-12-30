import { afterAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, newAccount, sql, newId } from './helpers'

afterAll(cleanUp)
const host = new URL(process.env.TEST_BASE_URL ?? 'http://localhost:3001').host

describe('changing where projects live', () => {
    it('moves every project, and old addresses of published ones redirect', async () => {
        const ana = await newAccount('projects-base')
        const site = (await ana.client.get(`/api/sites/${ana.siteId}`)).json
        expect(site.projectsPath).toBe('work')
        const visitor = new Client(`${site.slug}.${host}`)

        const live = (await ana.client.post(`/api/sites/${ana.siteId}/projects`, { title: 'Oak kitchen' })).json
        expect(live.path).toBe('/work/oak-kitchen')
        await ana.client.post(`/api/sites/${ana.siteId}/pages/${live.id}/publish`)
        const draft = (await ana.client.post(`/api/sites/${ana.siteId}/projects`, { title: 'Loft' })).json
        // Someone's older redirect pointed at the project's old address
        await ana.client.post(`/api/sites/${ana.siteId}/redirects`, { from: '/kitchens', to: '/work/oak-kitchen' })

        const r = await ana.client.post(`/api/sites/${ana.siteId}/projects/base`, { base: 'Case Studies' })
        expect(r.status).toBe(200)
        expect(r.json).toEqual({ projectsPath: 'case-studies', moved: 2, redirected: 1 })

        const list = (await ana.client.get(`/api/sites/${ana.siteId}/projects`)).json
        expect(list.map((p: { path: string }) => p.path).sort()).toEqual(['/case-studies/loft', '/case-studies/oak-kitchen'])
        expect(list.find((p: { id: string }) => p.id === draft.id).slug).toBe('loft')

        // The new address shows the project; the old one says where it went
        expect((await visitor.get('/api/public/page?path=/case-studies/oak-kitchen')).status).toBe(200)
        const old = await visitor.get('/api/public/page?path=/work/oak-kitchen')
        expect(old.json.data.redirect.to).toBe('/case-studies/oak-kitchen')
        const chained = await visitor.get('/api/public/page?path=/kitchens')
        expect(chained.json.data.redirect.to).toBe('/case-studies/oak-kitchen')

        // New projects go to the new place, and renaming one keeps it there
        const next = (await ana.client.post(`/api/sites/${ana.siteId}/projects`, { title: 'Garden room' })).json
        expect(next.path).toBe('/case-studies/garden-room')
        const renamed = await ana.client.patch(`/api/sites/${ana.siteId}/projects/${next.id}`, { slug: 'garden-studio' })
        expect(renamed.json.path).toBe('/case-studies/garden-studio')

        // Moving back: the project lives at /work again, and no redirect is left fighting it
        await ana.client.post(`/api/sites/${ana.siteId}/projects/base`, { base: 'work' })
        expect((await visitor.get('/api/public/page?path=/work/oak-kitchen')).status).toBe(200)
        const back = await visitor.get('/api/public/page?path=/case-studies/oak-kitchen')
        expect(back.json.data.redirect.to).toBe('/work/oak-kitchen')
    })

    it('refuses the blog’s address, and one a normal page already uses', async () => {
        const bob = await newAccount('projects-base-clash')
        expect((await bob.client.post(`/api/sites/${bob.siteId}/projects/base`, { base: 'blog' })).status).toBe(400)
        await sql`insert into pages (id, site_id, title, path, position, status, blocks) values (${newId()}, ${bob.siteId}, 'Team', '/about/team', 9, 'draft', '[]')`
        const r = await bob.client.post(`/api/sites/${bob.siteId}/projects/base`, { base: 'about' })
        expect(r.status).toBe(409)
        expect(r.json.statusMessage).toMatch(/\/about\/team/)
    })

    it('can only be changed by a site admin', async () => {
        const owner = await newAccount('projects-base-owner')
        const ed = await newAccount('projects-base-editor')
        await sql`insert into site_members (site_id, user_id, role) values (${owner.siteId}, ${ed.userId}, 'editor')`
        expect((await ed.client.post(`/api/sites/${owner.siteId}/projects/base`, { base: 'portfolio' })).status).toBe(403)
    })
})
