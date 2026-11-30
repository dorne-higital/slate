import { afterAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, makeAdmin, newAccount, sql } from './helpers'

afterAll(cleanUp)

describe('Slate’s own email (hello@slatecms.co.uk)', () => {
    it('is hidden from everyone but platform admins', async () => {
        const ana = await newAccount('slate-email-user')
        expect((await ana.client.get('/api/admin/slate-email')).status).toBe(404)
        expect((await ana.client.post('/api/admin/slate-email', {})).status).toBe(404)
        expect((await ana.client.put('/api/admin/slate-email', { to: 'x@example.com' })).status).toBe(404)
        expect((await new Client().get('/api/admin/slate-email')).status).toBe(401)
    })

    it('lets a platform admin see and change where it goes', async () => {
        const admin = await newAccount('slate-email-admin')
        await makeAdmin(admin.userId)
        const before = await admin.client.get('/api/admin/slate-email')
        expect(before.status).toBe(200)
        expect(before.json).toHaveProperty('receiving')
        expect((await admin.client.put('/api/admin/slate-email', { to: 'not an email' })).status).toBe(400)
        const to = `test+inbox-${Date.now()}@example.com`
        const saved = await admin.client.put('/api/admin/slate-email', { to })
        expect(saved.status).toBe(200)
        expect((await admin.client.get('/api/admin/slate-email')).json.to).toBe(to)
        await sql`delete from platform_settings where key = 'slate_mail_to'`
    })
})
