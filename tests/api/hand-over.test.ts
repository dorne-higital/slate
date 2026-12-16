import { afterAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, makeAdmin, newAccount, sql, testEmail } from './helpers'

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

describe('handing a site Slate built over to its business', () => {
    it('makes them owner and payer, takes off the preview and gives them a login link', async () => {
        const admin = await newAccount('ho-admin')
        await makeAdmin(admin.userId)
        const site = admin.siteId
        await sql`update sites set theme = coalesce(theme, '{}'::jsonb) || ${JSON.stringify({ headerStrip: true, headerStripLeft: 'A website preview for Jo, made with Slate', headerStripDot: true })}::jsonb where id = ${site}`
        await sql`update pages set no_index = true where site_id = ${site}`

        const nosy = await newAccount('ho-nosy')
        expect((await nosy.client.post(`/api/admin/sites/${site}/hand-over`, { name: 'Jo', email: testEmail('x') })).status).toBe(404)
        expect((await admin.client.post(`/api/admin/sites/${site}/hand-over`, { name: 'Jo', email: 'jo@nowhere' })).status).toBe(400)
        expect((await admin.client.post(`/api/admin/sites/${site}/hand-over`, { name: 'Jo', email: admin.email })).status).toBe(400)

        const email = testEmail('ho-jo')
        made.push(email)
        const r = await admin.client.post(`/api/admin/sites/${site}/hand-over`, { name: 'Jo Bloggs', email, goLive: true })
        expect(r.status).toBe(200)
        expect(r.json.existing).toBe(false)
        expect(r.json.link).toMatch(/\/welcome\?token=/)

        const [jo] = await sql`select id from "user" where email = ${email}` as { id: string }[]
        const members = await sql`select user_id, role from site_members where site_id = ${site}` as { user_id: string, role: string }[]
        expect(members.find(m => m.user_id === jo!.id)?.role).toBe('owner')
        expect(members.find(m => m.user_id === admin.userId)?.role).toBe('admin')
        const [s] = await sql`select billing_user_id, theme from sites where id = ${site}` as { billing_user_id: string, theme: { headerStrip: boolean, headerStripLeft: string } }[]
        expect(s!.billing_user_id).toBe(jo!.id)
        expect(s!.theme.headerStrip).toBe(false)
        expect(s!.theme.headerStripLeft).toBe('')
        expect((await sql`select 1 from pages where site_id = ${site} and no_index`).length).toBe(0)
        const [trial] = await sql`select trial_ends_at from billing_accounts where user_id = ${jo!.id}` as { trial_ends_at: string }[]
        expect(new Date(trial!.trial_ends_at).getTime()).toBeGreaterThan(Date.now() + 13 * 86400000)

        // Their login link works like an applicant's
        const token = new URL(r.json.link).searchParams.get('token')!
        const welcome = await new Client().get(`/api/welcome?token=${encodeURIComponent(token)}`)
        expect(welcome.json.email).toBe(email)
        const joClient = new Client()
        const signedIn = await joClient.post('/api/welcome', { token, password: 'a-good-long-password' })
        expect(signedIn.json.siteId).toBe(site)
        expect((await joClient.get(`/api/sites/${site}/billing`)).json.billing).toMatchObject({ youPay: true, status: 'trial' })

        // Once it's theirs it can't be handed over again
        expect((await admin.client.post(`/api/admin/sites/${site}/hand-over`, { name: 'Someone', email: testEmail('ho-again') })).status).toBe(409)
    })

    it('adds someone who already has an account, with no login link', async () => {
        const admin = await newAccount('ho-admin2')
        await makeAdmin(admin.userId)
        const other = await newAccount('ho-existing')
        const r = await admin.client.post(`/api/admin/sites/${admin.siteId}/hand-over`, { name: 'Ignored', email: other.email })
        expect(r.status).toBe(200)
        expect(r.json).toMatchObject({ existing: true, link: null })
        const [s] = await sql`select billing_user_id from sites where id = ${admin.siteId}` as { billing_user_id: string }[]
        expect(s!.billing_user_id).toBe(other.userId)
        expect((await other.client.get(`/api/sites/${admin.siteId}`)).status).toBe(200)
    })
})
