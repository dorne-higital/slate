import { readFileSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, newAccount, sql } from './helpers'

const host = new URL(process.env.TEST_BASE_URL ?? 'http://localhost:3001').host
// Without an email key the server logs what it would have sent; set this to its log to check the email itself
const log = process.env.TEST_SERVER_LOG

describe('form emails (Settings › General › Form emails)', () => {
    afterAll(cleanUp)

    it('saves who the email shows as from and its subject, and uses them', async () => {
        const owner = await newAccount('formemail')
        const mine = { from: 'person', subject: 'New contact form submission from {name}', message: 'Hi Paul,\n\n{name} filled in {form} on {page}.', button: false, look: 'slate' }
        const saved = await owner.client.req('PATCH', `/api/sites/${owner.siteId}`, { formEmail: mine })
        expect(saved.status).toBe(200)
        expect(saved.json.formEmail).toEqual(mine)
        expect((await owner.client.get(`/api/sites/${owner.siteId}`)).json.formEmail.subject).toBe('New contact form submission from {name}')
        // Junk is cleaned, not stored
        expect((await owner.client.req('PATCH', `/api/sites/${owner.siteId}`, { formEmail: { from: 'robot', subject: '' } })).json.formEmail).toEqual({ from: 'person', subject: 'New message from {name}', message: '', button: true, look: 'slate' })
        await owner.client.req('PATCH', `/api/sites/${owner.siteId}`, { formEmail: mine })

        const form = await owner.client.post(`/api/sites/${owner.siteId}/forms`, { name: 'Contact', fields: [{ label: 'Your name', kind: 'text', required: true }, { label: 'Email', kind: 'email', required: true }] })
        const [name, email] = form.json.fields
        const [{ slug }] = await sql`select slug from sites where id = ${owner.siteId}` as { slug: string }[]
        const visitor = new Client(`${slug}.${host}`)
        const sent = await visitor.post(`/api/public/forms/${form.json.id}`, { answers: { [name.id]: 'Jane Testperson', [email.id]: 'jane@example.com' }, startedAt: Date.now() - 10_000 })
        expect(sent.status).toBe(200)
        if (log) {
            await new Promise(r => setTimeout(r, 1500))
            const line = readFileSync(log, 'utf8').split('\n').reverse().find(l => l.includes('[email:not-sent]') && l.includes('Jane Testperson'))
            expect(line).toContain('"from":"Jane Testperson <')
            expect(line).toContain('"subject":"New contact form submission from Jane Testperson"')
            expect(line).toContain('"replyTo":"jane@example.com"')
            expect(line).toContain('Jane Testperson filled in Contact on')
            expect(line).not.toContain('Open in Slate')
        }
    })

    it('can use the site’s own colours and layout (Emails › New form reply › Look)', async () => {
        const owner = await newAccount('formemail-look')
        await owner.client.req('PATCH', `/api/sites/${owner.siteId}`, { formEmail: { look: 'site' }, business: { phone: '01234 567890' } })
        const form = await owner.client.post(`/api/sites/${owner.siteId}/forms`, { name: 'Contact', fields: [{ label: 'Your name', kind: 'text', required: true }, { label: 'Email', kind: 'email', required: true }] })
        const [name, email] = form.json.fields
        const [{ slug }] = await sql`select slug from sites where id = ${owner.siteId}` as { slug: string }[]
        const sent = await new Client(`${slug}.${host}`).post(`/api/public/forms/${form.json.id}`, { answers: { [name.id]: 'Sam Lookperson', [email.id]: 'sam@example.com' }, startedAt: Date.now() - 10_000 })
        expect(sent.status).toBe(200)
        if (log) {
            await new Promise(r => setTimeout(r, 1500))
            const line = readFileSync(log, 'utf8').split('\n').reverse().find(l => l.includes('[email:not-sent]') && l.includes('Sam Lookperson'))
            // The site's footer (its name and phone), not Slate's
            expect(line).toContain('01234 567890')
            expect(line).not.toContain('Slate · slatecms.co.uk')
        }
    })
})
