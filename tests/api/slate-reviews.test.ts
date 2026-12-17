import { afterAll, describe, expect, it } from 'vitest'
import { cleanUp, makeAdmin, newAccount } from './helpers'

afterAll(cleanUp)

describe('reviews of Slate', () => {
    it('keeps one review per person, editable, and shows them to platform admins to copy', async () => {
        const jo = await newAccount('rv-jo')
        const other = await newAccount('rv-other')
        const admin = await newAccount('rv-admin')
        await makeAdmin(admin.userId)

        // Nothing yet, and their own site to choose from
        const first = await jo.client.get('/api/me/review')
        expect(first.json.review).toBeNull()
        expect(first.json.sites.map((s: { id: string }) => s.id)).toContain(jo.siteId)

        // Permission and stars are required, and only their own site can go with it
        expect((await jo.client.put('/api/me/review', { rating: 5, text: 'Great', permission: false })).status).toBe(400)
        expect((await jo.client.put('/api/me/review', { rating: 0, text: 'Great', permission: true })).status).toBe(400)
        expect((await jo.client.put('/api/me/review', { rating: 5, text: 'Great', permission: true, siteId: other.siteId })).status).toBe(400)

        const sent = await jo.client.put('/api/me/review', { rating: 5, text: 'Dan built it in a week.', nameStyle: 'first', siteId: jo.siteId, showLink: true, permission: true })
        expect(sent.status).toBe(200)
        expect((await jo.client.get('/api/me/review')).json.review).toMatchObject({ rating: 5, text: 'Dan built it in a week.', nameStyle: 'first', siteId: jo.siteId, showLink: true })

        // Only platform admins see the list
        expect((await jo.client.get('/api/admin/reviews')).status).toBe(404)
        const mine = () => admin.client.get('/api/admin/reviews').then(r => (r.json as { id: string, email: string, status: string, changed: boolean, text: string, usedText: string | null, site: { address: string } | null }[]).find(x => x.email === jo.email)!)
        const listed = await mine()
        expect(listed).toMatchObject({ status: 'new', changed: false, text: 'Dan built it in a week.' })
        expect(listed.site?.address).toMatch(/^https:\/\//)

        // Marked as used, then edited: flagged as changed, with the used wording kept
        expect((await jo.client.patch(`/api/admin/reviews/${listed.id}`, { status: 'used' })).status).toBe(404)
        expect((await admin.client.patch(`/api/admin/reviews/${listed.id}`, { status: 'used' })).status).toBe(200)
        expect((await mine()).changed).toBe(false)
        expect((await jo.client.put('/api/me/review', { rating: 5, text: 'Dan built it in five days.', permission: true })).status).toBe(200)
        const edited = await mine()
        expect(edited).toMatchObject({ status: 'used', changed: true, text: 'Dan built it in five days.', usedText: 'Dan built it in a week.' })

        // Still one review for this person
        const all = (await admin.client.get('/api/admin/reviews')).json as { email: string }[]
        expect(all.filter(x => x.email === jo.email)).toHaveLength(1)
    })
    it('lets a platform admin add a review a client gave elsewhere, as that site owner’s own', async () => {
        const sam = await newAccount('rv-sam')
        const admin = await newAccount('rv-admin2')
        await makeAdmin(admin.userId)
        const body = { siteId: sam.siteId, rating: 5, text: 'Brilliant job on our new site.', nameStyle: 'business', showLink: true, permission: true }

        expect((await sam.client.post('/api/admin/reviews', body)).status).toBe(404)
        expect((await admin.client.post('/api/admin/reviews', { ...body, permission: false })).status).toBe(400)
        expect((await admin.client.post('/api/admin/reviews', body)).status).toBe(200)

        // It's theirs: on their Review Slate page, so they're not asked again and can edit it
        expect((await sam.client.get('/api/me/review')).json).toMatchObject({ prompt: false, review: { rating: 5, text: 'Brilliant job on our new site.', nameStyle: 'business', siteId: sam.siteId, showLink: true } })
        // Only one each
        expect((await admin.client.post('/api/admin/reviews', body)).status).toBe(409)
    })
})
