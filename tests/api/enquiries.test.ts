import { afterAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, makeAdmin, newAccount, sql, TURNSTILE_TEST_TOKEN } from './helpers'

// Project enquiries (slatecms.co.uk's closed home page) and the admin Enquiries panel.
// Needs the guides site's "Project enquiry" form on the dev database: node --env-file=.env scripts/seed-enquiry-form.mjs
describe('project enquiries', async () => {
    const form = await new Client().get('/api/marketing/enquiry')
    const available = form.json?.available === true
    const sent: string[] = []
    afterAll(async () => {
        if (sent.length) await sql`delete from form_replies where id = any(${sent})`
        await cleanUp()
    })

    it.skipIf(!available)('takes an enquiry and shows it to platform admins only', async () => {
        const fields = form.json.form.fields as { id: string, label: string, kind: string, required: boolean, options?: string[] }[]
        const answers: Record<string, string> = {}
        for (const f of fields) {
            if (f.kind === 'email') answers[f.id] = 'enquiry-test@example.com'
            else if (f.kind === 'select') answers[f.id] = /budget/i.test(f.label) ? '£500–750' : f.options![0]!
            else if (f.required) answers[f.id] = f.kind === 'text' && f === fields.find(x => x.kind === 'text') ? 'Enquiry Test' : 'Test answer'
        }
        const r = await new Client().post('/api/marketing/enquiry', { answers, startedAt: Date.now() - 10000, turnstile: TURNSTILE_TEST_TOKEN })
        expect(r.status).toBe(200)

        const someone = await newAccount('enquiry-viewer')
        expect([403, 404]).toContain((await someone.client.get('/api/admin/enquiries')).status)

        const admin = await newAccount('enquiry-admin')
        await makeAdmin(admin.userId)
        const list = await admin.client.get('/api/admin/enquiries')
        expect(list.status).toBe(200)
        const mine = list.json.enquiries.find((e: { email: string }) => e.email === 'enquiry-test@example.com')
        expect(mine).toMatchObject({ name: 'Enquiry Test', budget: '£500–750', read: false })
        sent.push(mine.id)

        const csv = await admin.client.get('/api/admin/enquiries?format=csv')
        expect(csv.text.split('\n')[0]).toContain('"Budget"')
        expect(csv.text).toContain('enquiry-test@example.com')
    })
})
