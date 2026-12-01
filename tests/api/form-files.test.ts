import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, newAccount, sql } from './helpers'

afterAll(cleanUp)
const host = new URL(process.env.TEST_BASE_URL ?? 'http://localhost:3001').host
// The smallest real PNG (1×1)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')

let ana: Awaited<ReturnType<typeof newAccount>>
let formId: string
let fileQ: string
let visitor: Client
beforeAll(async () => {
    ana = await newAccount('form-files')
    const site = (await ana.client.get(`/api/sites/${ana.siteId}`)).json
    visitor = new Client(`${site.slug}.${host}`)
    const forms = (await ana.client.get(`/api/sites/${ana.siteId}/forms`)).json
    formId = forms[0].id
    const fields = [...forms[0].fields, { label: 'Photos of your furniture', kind: 'files', required: false }]
    const saved = await ana.client.put(`/api/sites/${ana.siteId}/forms/${formId}`, { ...forms[0], fields })
    fileQ = saved.json.fields.find((f: { kind: string }) => f.kind === 'files').id
})

const answersFor = (fields: { id: string, kind: string }[]) => Object.fromEntries(fields.map(f => [f.id, f.kind === 'email' ? 'jo@example.com' : f.kind === 'phone' ? '07700 900123' : 'Hello']))

describe('photos on forms', () => {
    it('are attached by visitors, kept with the reply and only shown to the site’s team', async () => {
        const up = await visitor.upload(`/api/public/forms/${formId}/files`, 'chair.png', PNG, 'image/png')
        expect(up.status).toBe(200)
        expect(up.json).toMatchObject({ name: 'chair.png', type: 'image/png' })

        const form = (await ana.client.get(`/api/sites/${ana.siteId}/forms`)).json[0]
        const answers = { ...answersFor(form.fields.filter((f: { kind: string }) => f.kind !== 'files')), [fileQ]: [up.json.id] }
        const sent = await visitor.post(`/api/public/forms/${formId}`, { answers, startedAt: Date.now() - 10000 })
        expect(sent.status).toBe(200)

        const replies = (await ana.client.get(`/api/sites/${ana.siteId}/forms/${formId}/replies?status=all`)).json
        expect(replies[0].data['Photos of your furniture']).toBe('1 file attached')
        expect(replies[0].files).toHaveLength(1)
        const file = await ana.client.get(replies[0].files[0].url)
        expect(file.status).toBe(200)

        // Nobody else can open it, and it's never served as public media
        const eve = await newAccount('form-files-eve')
        expect((await eve.client.get(replies[0].files[0].url)).status).toBe(404)
        expect((await visitor.get(replies[0].files[0].url)).status).toBeGreaterThanOrEqual(401)
        const [row] = await sql`select key from form_uploads where id = ${up.json.id}` as { key: string }[]
        expect((await visitor.get(`/media/${row!.key}`)).status).toBe(404)

        // Deleting the reply deletes the file
        expect((await ana.client.del(`/api/sites/${ana.siteId}/replies/${replies[0].id}`)).status).toBe(200)
        expect((await sql`select id from form_uploads where id = ${up.json.id}`).length).toBe(0)
    })

    it('can’t be attached to someone else’s reply', async () => {
        // One visitor uploads; a different visitor (another address) sends a reply naming that upload
        const up = await visitor.upload(`/api/public/forms/${formId}/files`, 'chair.png', PNG, 'image/png', { 'cf-connecting-ip': '198.51.100.7' })
        expect(up.status).toBe(200)
        const form = (await ana.client.get(`/api/sites/${ana.siteId}/forms`)).json[0]
        const answers = { ...answersFor(form.fields.filter((f: { kind: string }) => f.kind !== 'files')), [fileQ]: [up.json.id] }
        const sent = await visitor.req('POST', `/api/public/forms/${formId}`, { answers, startedAt: Date.now() - 10000 }, { 'cf-connecting-ip': '203.0.113.9' })
        expect(sent.status).toBe(200)
        const [row] = await sql`select reply_id from form_uploads where id = ${up.json.id}` as { reply_id: string | null }[]
        expect(row!.reply_id).toBeNull()
    })

    it('refuse files that aren’t photos or PDFs, and forms without a files question', async () => {
        const html = await visitor.upload(`/api/public/forms/${formId}/files`, 'evil.png', Buffer.from('<html><script>alert(1)</script></html>'), 'image/png')
        expect(html.status).toBe(415)
        const bob = await newAccount('form-files-bob')
        const bobSite = (await bob.client.get(`/api/sites/${bob.siteId}`)).json
        const bobForm = (await bob.client.get(`/api/sites/${bob.siteId}/forms`)).json[0]
        const r = await new Client(`${bobSite.slug}.${host}`).upload(`/api/public/forms/${bobForm.id}/files`, 'chair.png', PNG, 'image/png')
        expect(r.status).toBe(400)
        // A form on another site can't be used from this site's address
        expect((await visitor.upload(`/api/public/forms/${bobForm.id}/files`, 'chair.png', PNG, 'image/png')).status).toBe(404)
    })
})
