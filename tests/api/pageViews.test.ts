import { afterAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, makeAdmin, newAccount, sql, flushViews } from './helpers'

// Slate's own page view counts for slatecms.co.uk (Admin → Marketing). Needs migration 0037 on the dev database.
const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const BOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'

describe('page view counts', () => {
    const path = `/view-test-${Date.now()}`
    afterAll(async () => {
        await sql`delete from marketing_views where path like '/view-test-%'`
        await cleanUp()
    })
    const send = (body: unknown, ua: string, extra: Record<string, string> = {}) => new Client().req('POST', '/api/public/view', body, { 'user-agent': ua, ...extra })

    it('counts every view exactly, with visits, referrers, countries and devices', async () => {
        expect((await send({ path, ref: 'www.google.com', visit: true }, CHROME, { 'cf-ipcountry': 'GB' })).status).toBe(204)
        await send({ path: `${path}/?utm_source=x`, visit: false }, CHROME, { 'cf-ipcountry': 'GB' })
        await send({ path, visit: true }, IPHONE, { 'cf-ipcountry': 'IE' })

        await flushViews()

        const rows = await sql`select path, ref, country, device, browser, os, visit from marketing_views where path = ${path} order by created_at`
        expect(rows).toHaveLength(3)
        expect(rows[0]).toMatchObject({ ref: 'www.google.com', country: 'GB', device: 'Desktop', browser: 'Chrome', os: 'macOS', visit: true })
        expect(rows[1]).toMatchObject({ ref: null, visit: false })
        expect(rows[2]).toMatchObject({ country: 'IE', device: 'Mobile', os: 'iOS' })

        const admin = await newAccount('views-admin')
        await makeAdmin(admin.userId)
        const m = await admin.client.get('/api/admin/marketing?days=7')
        expect(m.status).toBe(200)
        expect(m.json.visitorsFrom).toBe('slate')
        expect(m.json.countingSince).toBeTruthy()
        expect(m.json.visitors.pages.find((p: { label: string }) => p.label === path)).toMatchObject({ views: 3, visits: 2 })
        expect(m.json.visitors.countries.map((c: { label: string }) => c.label)).toContain('United Kingdom')
    })

    it('ignores robots, the CMS and admin pages, and junk', async () => {
        await send({ path, visit: true }, BOT)
        await send({ path: '/admin/marketing', visit: true }, CHROME)
        await send({ path: '/sites/abc', visit: true }, CHROME)
        expect((await send('not json', CHROME)).status).toBe(204)
        await flushViews()
        const [{ n }] = await sql`select count(*) as n from marketing_views where path = ${path} or path like '/admin%' or path like '/sites%'` as { n: number }[]
        expect(n).toBe(3)
    })
})
