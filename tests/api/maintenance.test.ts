import { afterAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, newAccount, TURNSTILE_TEST_TOKEN } from './helpers'

// Needs a server started with NUXT_PUBLIC_MAINTENANCE=true and NUXT_MAINTENANCE_DOOR set, e.g.
//   NUXT_PUBLIC_MAINTENANCE=true NUXT_MAINTENANCE_DOOR=local-test-door-1234567 npx nuxt dev --port 3005
//   TEST_MAINTENANCE_URL=http://localhost:3005 TEST_MAINTENANCE_DOOR=local-test-door-1234567 yarn test:api
const BASE = process.env.TEST_MAINTENANCE_URL
const DOOR = process.env.TEST_MAINTENANCE_DOOR
if (!BASE || !DOOR) console.log('Skipping maintenance tests: set TEST_MAINTENANCE_URL and TEST_MAINTENANCE_DOOR')

const get = (path: string, cookie = '') => fetch(`${BASE}${path}`, { redirect: 'manual', headers: cookie ? { cookie } : {} })
const post = (path: string, cookie = '') => fetch(`${BASE}${path}`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/json', 'origin': BASE!, ...(cookie ? { cookie } : {}) }, body: JSON.stringify({ email: 'nobody@example.com', password: 'wrong-password-123', name: 'X' }) })

describe.skipIf(!BASE || !DOOR)('closed for maintenance', () => {
    afterAll(cleanUp)

    it('shows the enquiry landing page', async () => {
        const home = await get('/')
        expect(home.status).toBe(200)
        const html = await home.text()
        expect(html).toContain('Sign in')
        expect(html).toContain('Tell us about your project')
        expect(html).not.toContain('Closed for maintenance')
        expect(html).not.toContain('up on the roof')
    })

    it('sends marketing pages, sign-up and the CMS home when signed out', async () => {
        for (const p of ['/signup', '/get-started', '/pricing', '/bespoke', '/admin', '/sites']) {
            const r = await get(p)
            expect(r.status, p).toBe(302)
            expect(new URL(r.headers.get('location')!, BASE).pathname, p).toBe('/')
        }
    })

    it('opens log in to everyone, never sign-up', async () => {
        for (const p of ['/login', '/forgot-password']) expect((await get(p)).status, p).toBe(200)
        expect((await post('/api/auth/sign-in/email')).status).not.toBe(503)
        for (const p of ['/api/signup', '/api/auth/sign-up/email']) expect((await post(p)).status, p).toBe(503)
    })

    it('closes the rest of the API when signed out', async () => {
        expect((await get('/api/sites')).status).toBe(503)
    })

    it('takes project enquiries', async () => {
        const r = await get('/api/marketing/enquiry')
        expect(r.status).toBe(200)
        expect(typeof (await r.json()).available).toBe('boolean')
    })

    it('opens an applicant’s login link to people not signed in', async () => {
        expect((await get('/welcome?token=not-a-real-token')).status).toBe(200)
        const r = await get('/api/welcome?token=not-a-real-token')
        expect(r.status).not.toBe(503)
        expect(r.status).toBeLessThan(500)
    })

    it('lets someone with an account sign in and use the CMS, but not the marketing pages or sign-up', async () => {
        // Made on the normal dev server (sign-up is closed here); same database
        const { email, siteId } = await newAccount('closed-sign-in')
        const c = new Client(undefined, BASE)
        const r = await c.req('POST', '/api/auth/sign-in/email', { email, password: 'correct-horse-battery' }, { 'x-turnstile-token': TURNSTILE_TEST_TOKEN })
        expect(r.status).toBe(200)
        expect((await c.get('/api/me')).status).toBe(200)
        expect((await c.get(`/api/sites/${siteId}/pages`)).status).toBe(200)
        expect((await c.get('/sites')).status).toBe(200)
        expect((await c.get('/pricing')).status).toBe(302)
        expect((await c.post('/api/auth/sign-up/email', { email: 'x@example.com', password: 'whatever-123456', name: 'X' })).status).toBe(503)
    })

    it('sends the old private address to log in', async () => {
        const door = await get(`/${DOOR}`)
        expect(door.status).toBe(302)
        expect(new URL(door.headers.get('location')!, BASE).pathname).toBe('/login')
        // A wrong address is just another page
        expect(new URL((await get(`/${DOOR}x`)).headers.get('location')!, BASE).pathname).toBe('/')
    })
})
