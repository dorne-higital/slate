import { afterAll, describe, expect, it } from 'vitest'
import { cleanUp, makeAdmin, newAccount, sql } from './helpers'

afterAll(cleanUp)

// These send a confirmation, so they're POSTs: Cloudflare drops DELETE bodies (see tests/unit/deleteRoutes.test.ts)
describe('deleting things that need confirming', () => {
    it('deletes a site once its name is typed', async () => {
        const ana = await newAccount('delete-site')
        const [{ name }] = await sql`select name from sites where id = ${ana.siteId}` as { name: string }[]
        expect((await ana.client.post(`/api/sites/${ana.siteId}/delete`, { confirm: 'not it' })).status).toBe(400)
        expect((await ana.client.post(`/api/sites/${ana.siteId}/delete`, { confirm: name })).status).toBe(200)
        const [row] = await sql`select deleted_at from sites where id = ${ana.siteId}` as { deleted_at: string | null }[]
        expect(row!.deleted_at).not.toBeNull()
    })

    it('lets platform admins remove a deleted site for good once its name is typed', async () => {
        const admin = await newAccount('purge-admin')
        await makeAdmin(admin.userId)
        const ana = await newAccount('purge-site')
        const [{ name }] = await sql`select name from sites where id = ${ana.siteId}` as { name: string }[]
        const purge = (who: typeof ana, confirm: string) => who.client.post(`/api/admin/sites/${ana.siteId}/purge`, { confirm })
        // Only admins, and only once it's been deleted
        expect((await purge(ana, name)).status).toBe(404)
        const live = await purge(admin, name)
        expect(live.status).toBe(400)
        expect(live.json.statusMessage).toBe('Delete the site first. Only deleted sites can be removed for good.')
        expect((await ana.client.post(`/api/sites/${ana.siteId}/delete`, { confirm: name })).status).toBe(200)
        expect((await purge(admin, 'not it')).status).toBe(400)
        expect((await purge(admin, name)).status).toBe(200)
        expect((await sql`select id from sites where id = ${ana.siteId}`).length).toBe(0)
    })

    it('deletes an account with its password', async () => {
        const bob = await newAccount('delete-me')
        expect((await bob.client.post('/api/me/delete', { password: 'wrong-password-here' })).status).toBe(400)
        expect((await bob.client.post('/api/me/delete', { password: 'correct-horse-battery' })).status).toBe(200)
        expect((await sql`select id from "user" where id = ${bob.userId}`).length).toBe(0)
    })
})
