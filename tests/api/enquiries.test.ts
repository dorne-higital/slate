import { afterAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, makeAdmin, newAccount, sql, TURNSTILE_TEST_TOKEN } from './helpers'

// Project enquiries (the chat on slatecms.co.uk's home page) become applications in Admin → Applications.
// Needs the guides site's "Project enquiry" form on the dev database: node --env-file=.env scripts/seed-enquiry-form.mjs
describe('project enquiries', async () => {
    const form = await new Client().get('/api/marketing/enquiry')
    const available = form.json?.available === true
    const EMAIL = `enquiry-test-${Date.now()}@example.com`
    afterAll(async () => {
        await sql`delete from applications where email = ${EMAIL}`
        await cleanUp()
    })

    function answersFor(name: string) {
        const fields = form.json.form.fields as { id: string, label: string, kind: string, required: boolean, options?: string[] }[]
        const answers: Record<string, string> = {}
        for (const f of fields) {
            if (f.kind === 'email') answers[f.id] = EMAIL
            else if (f.kind === 'select') answers[f.id] = /budget/i.test(f.label) ? '£500–750' : f.options![0]!
            else if (/your name/i.test(f.label)) answers[f.id] = name
            else if (/business name/i.test(f.label)) answers[f.id] = 'Bloggs Catering'
            else if (f.required) answers[f.id] = 'Test answer'
        }
        return answers
    }

    it.skipIf(!available)('lands in Applications for platform admins only, and a second one updates it', async () => {
        const before = (await sql`select count(*)::int n from form_replies`)[0]!.n
        const r = await new Client().post('/api/marketing/enquiry', { answers: answersFor('Billy Bloggs'), startedAt: Date.now() - 10000, turnstile: TURNSTILE_TEST_TOKEN })
        expect(r.status).toBe(200)
        // Not kept as a form reply any more
        expect((await sql`select count(*)::int n from form_replies`)[0]!.n).toBe(before)

        const rows = await sql`select * from applications where email = ${EMAIL}`
        expect(rows).toHaveLength(1)
        expect(rows[0]).toMatchObject({ status: 'new', name: 'Billy Bloggs', business: 'Bloggs Catering' })
        expect(rows[0]!.answers).toMatchObject({ budget: '£500–750', sector: 'other', plan: 'unsure' })

        const someone = await newAccount('enquiry-viewer')
        expect([403, 404]).toContain((await someone.client.get('/api/admin/applications')).status)
        const admin = await newAccount('enquiry-admin')
        await makeAdmin(admin.userId)
        const list = await admin.client.get('/api/admin/applications')
        expect(list.status).toBe(200)
        expect(JSON.stringify(list.json)).toContain(EMAIL)

        // Sending again while it's still new updates the same application
        await new Client().post('/api/marketing/enquiry', { answers: answersFor('Billy B'), startedAt: Date.now() - 10000, turnstile: TURNSTILE_TEST_TOKEN })
        const again = await sql`select name from applications where email = ${EMAIL}`
        expect(again.map(a => a.name)).toEqual(['Billy B'])
    })

    it.skipIf(!available)('keeps the demo they liked, but only a real one from the front page', async () => {
        const admin = await newAccount('enquiry-demo-admin')
        await makeAdmin(admin.userId)
        const demo = await newAccount('enquiry-demo-site')
        const [{ slug }] = await sql`select slug from sites where id = ${demo.siteId}` as { slug: string }[]
        const [old] = await sql`select value from platform_settings where key = 'showcase'` as { value: unknown }[]
        try {
            await admin.client.put('/api/admin/showcase', { list: [{ siteId: demo.siteId, kind: 'Café', blurb: '', image: '' }] })
            const send = (d: string) => new Client().post('/api/marketing/enquiry', { answers: answersFor('Demo Liker'), demo: d, startedAt: Date.now() - 10000, turnstile: TURNSTILE_TEST_TOKEN })
            await sql`delete from applications where email = ${EMAIL}`
            expect((await send('made-up-demo')).status).toBe(200)
            expect(((await sql`select answers from applications where email = ${EMAIL}`)[0]!.answers as { demo?: string }).demo).toBeUndefined()
            await sql`delete from applications where email = ${EMAIL}`
            expect((await send(slug)).status).toBe(200)
            expect(((await sql`select answers from applications where email = ${EMAIL}`)[0]!.answers as { demo?: string }).demo).toBe(slug)
        } finally {
            await admin.client.put('/api/admin/showcase', { list: old?.value ?? [] })
        }
    })
})
