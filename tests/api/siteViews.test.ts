import { afterAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, newAccount, sql, flushViews } from './helpers'

// Exact page view counts for each client site's Overview (instead of Cloudflare's sampled ones). Needs migration 0039.
const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const BOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
const host = new URL(process.env.TEST_BASE_URL ?? 'http://localhost:3001').host

describe('client site visitor counts', () => {
    afterAll(cleanUp)

    it('counts every view on the site exactly and shows them on the Overview', async () => {
        const owner = await newAccount('siteviews')
        const [{ slug }] = await sql`select slug from sites where id = ${owner.siteId}` as { slug: string }[]
        const visitor = new Client(`${slug}.${host}`)
        const send = (body: unknown, ua = CHROME) => visitor.req('POST', '/api/public/site-view', body, { 'user-agent': ua })

        expect((await send({ path: '/', visit: true })).status).toBe(204)
        await send({ path: '/about/?utm_source=x', visit: false })
        await send({ path: '/', visit: true })
        // Not counted: robots, junk and API addresses
        await send({ path: '/', visit: true }, BOT)
        await send('not json')
        await send({ path: '/api/public/page', visit: true })

        await flushViews()

        const rows = await sql`select path, visit from site_views where site_id = ${owner.siteId} order by created_at` as { path: string, visit: boolean }[]
        expect(rows).toEqual([{ path: '/', visit: true }, { path: '/about', visit: false }, { path: '/', visit: true }])

        const v = await owner.client.get(`/api/sites/${owner.siteId}/visitors`)
        expect(v.status).toBe(200)
        expect(v.json).toMatchObject({ available: true, visits: 2, pageViews: 3 })
        expect(v.json.since).toBeTruthy()
        expect(v.json.pages[0]).toEqual({ path: '/', views: 2 })
        expect(v.json.days.at(-1).visits).toBe(2)
    })

    it('counts nothing on Slate’s own address or when the owner switched stats off', async () => {
        const owner = await newAccount('siteviews-off')
        await sql`update sites set integrations = '{"stats":"off"}' where id = ${owner.siteId}`
        const [{ slug }] = await sql`select slug from sites where id = ${owner.siteId}` as { slug: string }[]
        await new Client(`${slug}.${host}`).req('POST', '/api/public/site-view', { path: '/', visit: true }, { 'user-agent': CHROME })
        await new Client().req('POST', '/api/public/site-view', { path: '/', visit: true }, { 'user-agent': CHROME })
        await flushViews()
        const [{ n }] = await sql`select count(*) as n from site_views where site_id = ${owner.siteId}` as { n: number }[]
        expect(n).toBe(0)
        expect((await owner.client.get(`/api/sites/${owner.siteId}/visitors`)).json).toEqual({ available: false })
    })
})
