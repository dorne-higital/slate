import { afterAll, describe, expect, it } from 'vitest'
import { cleanUp, newAccount, sql } from './helpers'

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

    it('deletes an account with its password', async () => {
        const bob = await newAccount('delete-me')
        expect((await bob.client.post('/api/me/delete', { password: 'wrong-password-here' })).status).toBe(400)
        expect((await bob.client.post('/api/me/delete', { password: 'correct-horse-battery' })).status).toBe(200)
        expect((await sql`select id from "user" where id = ${bob.userId}`).length).toBe(0)
    })
})
