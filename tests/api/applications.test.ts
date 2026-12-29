import { afterAll, describe, expect, it } from 'vitest'
import { BASE, Client, cleanUp, makeAdmin, newAccount, sql, testEmail, TURNSTILE_TEST_TOKEN } from './helpers'

const made: string[] = []
afterAll(async () => {
    for (const email of made) {
        const users = await sql`select id from "user" where email = ${email}` as { id: string }[]
        for (const { id } of users) {
            await sql`delete from sites where billing_user_id = ${id}`
            await sql`delete from billing_accounts where user_id = ${id}`
            await sql`delete from "user" where id = ${id}`
        }
        await sql`delete from applications where email = ${email}`
    }
    await cleanUp()
})

const form = (email: string) => ({
    name: 'Dave Price', email, phone: '07700 900123', business: `Dave Price Plumbing ${Date.now()}`, sector: 'plumber', sectorOther: '', town: 'Chester',
    website: '', about: 'Boilers and bathrooms.', pages: ['Home', 'Services', 'Contact'], domain: 'want', domainName: 'daveplumbing.co.uk',
    plan: 'business', extra: '', palette: 'custom', theme: { primary: '#123456', accent: '#E8A33A', headingFont: 'Fraunces', bodyFont: 'Inter', corners: 'round' }, colours: '', logo: 'no', turnstile: TURNSTILE_TEST_TOKEN, source: { ref: 'www.google.co.uk', landing: '/websites-for/trades' }
})

describe('applying instead of signing up', () => {
    it('closes open sign-up to the public', async () => {
        const r = await new Client().post('/api/signup', { name: 'x', email: testEmail('closed'), password: 'correct-horse-battery', siteName: 'x', layout: 'blank', country: 'GB', turnstile: TURNSTILE_TEST_TOKEN })
        expect(r.status).toBe(403)
        expect(r.json.statusMessage).toMatch(/slatecms.co.uk/)
        expect((await new Client().get('/api/public/signup-open')).json.open).toBe(false)
    })

    it('checks the application and says which step to fix', async () => {
        const c = new Client()
        const r = await c.post('/api/public/apply', { ...form(testEmail('apply-bad')), business: '' })
        expect(r.status).toBe(400)
        expect(r.json.data?.step ?? r.json.step).toBe(2)
        expect((await c.post('/api/public/apply', { ...form(testEmail('apply-bot')), turnstile: '' })).status).toBe(400)
        // The hidden field only bots fill in: accepted quietly, nothing stored
        const bot = testEmail('apply-honeypot')
        expect((await c.post('/api/public/apply', { ...form(bot), company_url: 'http://spam' })).status).toBe(200)
        expect((await sql`select id from applications where email = ${bot}`).length).toBe(0)
    })

    it('takes an application through to a working login', async () => {
        const email = testEmail('apply-dave')
        made.push(email)
        const visitor = new Client()
        expect((await visitor.post('/api/public/apply', form(email))).status).toBe(200)
        // Applying twice updates the same application
        expect((await visitor.post('/api/public/apply', { ...form(email), town: 'Wrexham' })).status).toBe(200)
        const rows = await sql`select id, answers->>'town' as town, status, source from applications where email = ${email}` as { id: string, town: string, status: string, source: { ref?: string } }[]
        expect(rows.length).toBe(1)
        expect(rows[0]!.town).toBe('Wrexham')
        expect(rows[0]!.status).toBe('new')
        expect(rows[0]!.source.ref).toBe('www.google.co.uk')
        const id = rows[0]!.id

        const someone = await newAccount('apply-nosy')
        expect((await someone.client.get('/api/admin/applications')).status).toBe(404)
        expect((await someone.client.post(`/api/admin/applications/${id}/create`, {})).status).toBe(404)

        const admin = await newAccount('apply-admin')
        await makeAdmin(admin.userId)
        const list = await admin.client.get('/api/admin/applications')
        expect(list.json.find((a: { id: string }) => a.id === id)?.business).toMatch(/Dave Price Plumbing/)

        // Create: account and site, no emails, no usable password yet
        const created = await admin.client.post(`/api/admin/applications/${id}/create`, {})
        expect(created.status).toBe(200)
        expect(created.json.siteId).toBeTruthy()
        expect((await admin.client.post(`/api/admin/applications/${id}/create`, {})).status).toBe(409)
        const [user] = await sql`select id, email_verified from "user" where email = ${email}` as { id: string, email_verified: boolean }[]
        expect(user!.email_verified).toBe(true)
        const [site] = await sql`select billing_user_id, theme from sites where id = ${created.json.siteId}` as { billing_user_id: string, theme: { primary?: string, headingFont?: string } }[]
        expect(site!.billing_user_id).toBe(user!.id)
        // A plumber starts without Food & drink or Events, with Projects
        const [sections] = await sql`select hidden_sections from sites where id = ${created.json.siteId}` as { hidden_sections: string[] }[]
        expect([...sections!.hidden_sections].sort()).toEqual(['events', 'food'])
        // Exactly the pages they asked for: Home first, Contact last, each with its starting layout
        const pages = await sql`select title, path, blocks from pages where site_id = ${created.json.siteId} order by position` as { title: string, path: string, blocks: { type: string }[] }[]
        expect(pages.map(p => p.title)).toEqual(['Home', 'Services', 'Get a quote'])
        expect(pages[0]!.blocks[0]!.type).toBe('hero')
        expect(pages[1]!.blocks.map(b => b.type)).toEqual(['hero', 'services', 'steps', 'cta'])
        expect(pages[2]!.blocks.map(b => b.type)).toEqual(['hero', 'contact', 'form'])
        // The trade template's starting photos are in their media library (when the photos are in local storage)
        const media = await sql`select filename from media where site_id = ${created.json.siteId}` as { filename: string }[]
        expect(media.every(m => m.filename.startsWith('starter-trade-'))).toBe(true)
        // Their phone and email are in Business details, so the footer and contact blocks can show them
        const [details] = await sql`select business from sites where id = ${created.json.siteId}` as { business: { phone: string, email: string } }[]
        expect(details!.business.email).toBe(email)
        // Their chosen look is already on the site
        expect(site!.theme.primary).toBe('#123456')
        expect(site!.theme.headingFont).toBe('Fraunces')
        expect(site!.theme.corners).toBe('round')
        expect((await new Client().req('POST', '/api/auth/sign-in/email', { email, password: 'correct-horse-battery' }, { 'x-turnstile-token': TURNSTILE_TEST_TOKEN })).status).not.toBe(200)

        // Send the login link
        const sent = await admin.client.post(`/api/admin/applications/${id}/invite`, {})
        expect(sent.status).toBe(200)
        const token = new URL(sent.json.link).searchParams.get('token')!
        expect(token.length).toBeGreaterThan(30)

        // The client opens it, chooses a password, and is signed in on their site
        const dave = new Client()
        const who = await dave.get(`/api/welcome?token=${encodeURIComponent(token)}`)
        expect(who.status).toBe(200)
        expect(who.json.email).toBe(email)
        expect((await dave.post('/api/welcome', { token, password: 'short' })).status).toBe(400)
        const done = await dave.post('/api/welcome', { token, password: 'a-good-long-password' })
        expect(done.status).toBe(200)
        expect(done.json.siteId).toBe(created.json.siteId)
        expect((await dave.get(`/api/sites/${created.json.siteId}`)).status).toBe(200)
        // One use only
        expect((await new Client().post('/api/welcome', { token, password: 'another-long-password' })).status).toBe(410)
        // And the new password works
        expect((await new Client().req('POST', '/api/auth/sign-in/email', { email, password: 'a-good-long-password' }, { 'x-turnstile-token': TURNSTILE_TEST_TOKEN })).status).toBe(200)
    })

    it('takes a logo with the application and puts it on the new site', async () => {
        const email = testEmail('apply-logo')
        made.push(email)
        // A 1×1 PNG
        const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
        const send = (file: Blob, name: string) => {
            const body = new FormData()
            body.append('data', JSON.stringify({ ...form(email), logo: 'yes' }))
            body.append('logo', file, name)
            return fetch(`${BASE}/api/public/apply`, { method: 'POST', body, headers: { origin: BASE } })
        }
        expect((await send(new Blob(['<svg onload="alert(1)"/>'], { type: 'image/svg+xml' }), 'logo.svg')).status).toBe(415)
        expect((await send(new Blob([png], { type: 'image/png' }), 'logo.png')).status).toBe(200)
        const [app] = await sql`select id, logo_key from applications where email = ${email}` as { id: string, logo_key: string }[]
        expect(app!.logo_key).toMatch(/^applications\/.+\.png$/)

        const admin = await newAccount('apply-logo-admin')
        await makeAdmin(admin.userId)
        expect((await admin.client.get(`/api/admin/applications/${app!.id}/logo`)).status).toBe(200)
        expect((await new Client().get(`/api/admin/applications/${app!.id}/logo`)).status).toBe(401)
        const created = await admin.client.post(`/api/admin/applications/${app!.id}/create`, {})
        expect(created.status).toBe(200)
        const [site] = await sql`select theme from sites where id = ${created.json.siteId}` as { theme: { logo?: string } }[]
        expect(site!.theme.logo).toMatch(/\.png$/)
        const files = await sql`select content_type from media where site_id = ${created.json.siteId}` as { content_type: string }[]
        expect(files.some(f => f.content_type === 'image/png')).toBe(true)
    })

    it('lets the admin delete an application, with its account and site', async () => {
        const email = testEmail('apply-delete')
        made.push(email)
        await new Client().post('/api/public/apply', form(email))
        const [{ id }] = await sql`select id from applications where email = ${email}` as { id: string }[]
        const nosy = await newAccount('apply-delete-nosy')
        expect((await nosy.client.post(`/api/admin/applications/${id}/delete`, { withAccount: true })).status).toBe(404)

        const admin = await newAccount('apply-delete-admin')
        await makeAdmin(admin.userId)
        const created = await admin.client.post(`/api/admin/applications/${id}/create`, {})
        expect(created.status).toBe(200)
        const [{ business }] = await sql`select business from applications where id = ${id}` as { business: string }[]
        // The business name has to be typed to confirm
        expect((await admin.client.post(`/api/admin/applications/${id}/delete`, { withAccount: true })).status).toBe(400)
        expect((await admin.client.post(`/api/admin/applications/${id}/delete`, { withAccount: true, confirm: 'wrong' })).status).toBe(400)
        const r = await admin.client.post(`/api/admin/applications/${id}/delete`, { withAccount: true, confirm: ` ${business.toLowerCase()} ` })
        expect(r.status).toBe(200)
        expect(r.json).toMatchObject({ application: true, account: true, site: true })
        expect((await sql`select id from applications where id = ${id}`).length).toBe(0)
        expect((await sql`select id from "user" where email = ${email}`).length).toBe(0)
        expect((await sql`select id from sites where id = ${created.json.siteId}`).length).toBe(0)

        // An account that's also on someone else's site is kept
        const email2 = testEmail('apply-delete-shared')
        made.push(email2)
        await new Client().post('/api/public/apply', form(email2))
        const [{ id: id2 }] = await sql`select id from applications where email = ${email2}` as { id: string }[]
        await admin.client.post(`/api/admin/applications/${id2}/create`, {})
        const [{ id: uid }] = await sql`select id from "user" where email = ${email2}` as { id: string }[]
        await sql`insert into site_members (site_id, user_id, role) values (${admin.siteId}, ${uid}, 'editor')`
        const [{ business: business2 }] = await sql`select business from applications where id = ${id2}` as { business: string }[]
        const kept = await admin.client.post(`/api/admin/applications/${id2}/delete`, { withAccount: true, confirm: business2 })
        expect(kept.status).toBe(409)
        expect((await sql`select id from applications where id = ${id2}`).length).toBe(1)
    })

    it('starts the site with the sections the admin chose', async () => {
        const email = testEmail('apply-cafe')
        made.push(email)
        await new Client().post('/api/public/apply', { ...form(email), business: `Corner Café ${Date.now()}`, sector: 'cafe' })
        const [app] = await sql`select id from applications where email = ${email}` as { id: string }[]
        const admin = await newAccount('apply-admin-sections')
        await makeAdmin(admin.userId)
        const created = await admin.client.post(`/api/admin/applications/${app!.id}/create`, { hiddenSections: ['blog', 'not-a-section'] })
        expect(created.status).toBe(200)
        const [site] = await sql`select hidden_sections from sites where id = ${created.json.siteId}` as { hidden_sections: string[] }[]
        expect(site!.hidden_sections).toEqual(['blog'])
    })

    it('lets the admin decline with a private note', async () => {
        const email = testEmail('apply-decline')
        made.push(email)
        await new Client().post('/api/public/apply', form(email))
        const [{ id }] = await sql`select id from applications where email = ${email}` as { id: string }[]
        const admin = await newAccount('apply-admin2')
        await makeAdmin(admin.userId)
        const r = await admin.client.patch(`/api/admin/applications/${id}`, { status: 'declined', adminNote: 'Not a fit' })
        expect(r.status).toBe(200)
        const [row] = await sql`select status, admin_note from applications where id = ${id}` as { status: string, admin_note: string }[]
        expect(row).toEqual({ status: 'declined', admin_note: 'Not a fit' })
    })
})
