import { describe, expect, it } from 'vitest'

// Needs a server started with NUXT_PUBLIC_MAINTENANCE=true and NUXT_MAINTENANCE_DOOR set, e.g.
//   NUXT_PUBLIC_MAINTENANCE=true NUXT_MAINTENANCE_DOOR=local-test-door-1234567 npx nuxt dev --port 3005
//   TEST_MAINTENANCE_URL=http://localhost:3005 TEST_MAINTENANCE_DOOR=local-test-door-1234567 yarn test:api
const BASE = process.env.TEST_MAINTENANCE_URL
const DOOR = process.env.TEST_MAINTENANCE_DOOR
if (!BASE || !DOOR) console.log('Skipping maintenance tests: set TEST_MAINTENANCE_URL and TEST_MAINTENANCE_DOOR')

const get = (path: string, cookie = '') => fetch(`${BASE}${path}`, { redirect: 'manual', headers: cookie ? { cookie } : {} })
const post = (path: string, cookie = '') => fetch(`${BASE}${path}`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/json', 'origin': BASE!, ...(cookie ? { cookie } : {}) }, body: JSON.stringify({ email: 'nobody@example.com', password: 'wrong-password-123', name: 'X' }) })

describe.skipIf(!BASE || !DOOR)('closed for maintenance', () => {
    it('shows the closed page as a short break', async () => {
        const home = await get('/')
        expect(home.status).toBe(503)
        expect(home.headers.get('retry-after')).toBe('3600')
        expect(await home.text()).toContain('Closed for maintenance')
    })

    it('sends every other page home, log in and sign-up included', async () => {
        for (const p of ['/login', '/signup', '/get-started', '/pricing', '/bespoke', '/admin', '/sites', '/forgot-password']) {
            const r = await get(p)
            expect(r.status, p).toBe(302)
            expect(new URL(r.headers.get('location')!, BASE).pathname, p).toBe('/')
        }
    })

    it('closes the API, signing in and signing up', async () => {
        for (const p of ['/api/signup', '/api/auth/sign-up/email', '/api/auth/sign-in/email']) expect((await post(p)).status, p).toBe(503)
    })

    it('opens only the log in page through the private address, never sign-up', async () => {
        const door = await get(`/${DOOR}`)
        expect(door.status).toBe(302)
        expect(new URL(door.headers.get('location')!, BASE).pathname).toBe('/login')
        const cookie = door.headers.get('set-cookie')!.split(';')[0]!
        expect((await get('/login', cookie)).status).toBe(200)
        expect((await post('/api/auth/sign-in/email', cookie)).status).not.toBe(503)
        expect((await get('/get-started', cookie)).status).toBe(302)
        expect((await post('/api/auth/sign-up/email', cookie)).status).toBe(503)
        // A wrong address is just another page
        expect(new URL((await get(`/${DOOR}x`)).headers.get('location')!, BASE).pathname).toBe('/')
    })
})
