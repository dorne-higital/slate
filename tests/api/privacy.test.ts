import { afterAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, newAccount, sql } from './helpers'

// The privacy policy Slate writes for every site at /privacy, until the owner makes their own or switches it off
const host = new URL(process.env.TEST_BASE_URL ?? 'http://localhost:3001').host

describe('automatic privacy policy', () => {
    afterAll(cleanUp)

    it('serves one written from the site, links it in the footer, and can be made their own or switched off', async () => {
        const owner = await newAccount('privacy')
        const [{ slug }] = await sql`select slug from sites where id = ${owner.siteId}` as { slug: string }[]
        await sql`update sites set business = ${JSON.stringify({ email: 'hello@privacy.test', address: '1 High Street', phone: '', hours: {}, hoursNote: '' })}::jsonb, integrations = '{"timely":"privacytest"}'::jsonb where id = ${owner.siteId}`
        const visitor = new Client(`${slug}.${host}`)

        const p = await visitor.get('/api/public/page?path=/privacy')
        expect(p.status).toBe(200)
        expect(p.json.page.title).toBe('Privacy policy')
        const body = p.json.page.blocks[0].props.body as string
        expect(body).toContain('email us at hello@privacy.test')
        expect(body).toContain('through Timely')
        expect(p.json.menus.legal.map((i: { url: string }) => i.url)).toContain('/privacy')
        // Every page's footer gets the link
        expect((await visitor.get('/api/public/page?path=/')).json.menus.legal.some((i: { url: string }) => i.url === '/privacy')).toBe(true)

        const status = await owner.client.get(`/api/sites/${owner.siteId}/privacy`)
        expect(status.json.mode).toBe('auto')

        // Make it my own: a normal published page with the same words
        const own = await owner.client.post(`/api/sites/${owner.siteId}/privacy`, { action: 'own' })
        expect(own.status).toBe(200)
        const [page] = await sql`select path, status, published_blocks from pages where id = ${own.json.pageId}` as { path: string, status: string, published_blocks: { props: { body: string } }[] }[]
        expect(page).toMatchObject({ path: '/privacy', status: 'published' })
        expect(page!.published_blocks[0]!.props.body).toContain('hello@privacy.test')
        expect((await owner.client.get(`/api/sites/${owner.siteId}/privacy`)).json.mode).toBe('own')
        expect((await owner.client.post(`/api/sites/${owner.siteId}/privacy`, { action: 'own' })).status).toBe(409)

        // Switched off (and their page gone): no page, no link
        await sql`delete from pages where id = ${own.json.pageId}`
        expect((await owner.client.post(`/api/sites/${owner.siteId}/privacy`, { action: 'off' })).status).toBe(200)
        expect((await owner.client.get(`/api/sites/${owner.siteId}/privacy`)).json.mode).toBe('off')
        const off = await visitor.get('/api/public/page?path=/privacy')
        expect(off.json?.page?.title === 'Privacy policy' && off.status === 200).toBe(false)
        expect((await visitor.get('/api/public/page?path=/')).json.menus.legal.some((i: { url: string }) => i.url === '/privacy')).toBe(false)
        // Saving SEO settings doesn't switch it back on
        await owner.client.req('PUT', `/api/sites/${owner.siteId}/seo`, { titleSuffix: ' | Test' })
        expect((await owner.client.get(`/api/sites/${owner.siteId}/privacy`)).json.mode).toBe('off')
        expect((await owner.client.post(`/api/sites/${owner.siteId}/privacy`, { action: 'on' })).status).toBe(200)
        expect((await owner.client.get(`/api/sites/${owner.siteId}/privacy`)).json.mode).toBe('auto')
    })
})
