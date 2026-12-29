import { readFileSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, newAccount, sql } from './helpers'

const host = new URL(process.env.TEST_BASE_URL ?? 'http://localhost:3001').host
// Without an email key the server logs what it would have sent; set this to its log to check the emails themselves
const log = process.env.TEST_SERVER_LOG
const sentTo = async (to: string, subject: string) => {
    await new Promise(r => setTimeout(r, 1500))
    return readFileSync(log!, 'utf8').split('\n').reverse().find(l => l.includes('[email:not-sent]') && l.includes(`"to":"${to}"`) && l.includes(subject))
}

describe('Emails: customer emails for events', () => {
    afterAll(cleanUp)

    it('saves the look and words, sends tests, and emails people as their place changes', async () => {
        const owner = await newAccount('emails')
        const saved = await owner.client.req('PATCH', `/api/sites/${owner.siteId}`, {
            emails: { look: { layout: 'banner', colour: '#0f766e' }, emails: { eventConfirmed: { subject: 'See you at {event}, {first}' }, eventReleased: { on: true } } }
        })
        expect(saved.status).toBe(200)
        expect(saved.json.emails.look).toMatchObject({ layout: 'banner', colour: '#0f766e' })
        expect(saved.json.emails.emails.eventReceived.on).toBe(true)
        expect((await owner.client.get(`/api/sites/${owner.siteId}`)).json.emails.emails.eventConfirmed.subject).toBe('See you at {event}, {first}')

        // A test goes to the person signed in, not to customers
        const test = await owner.client.post(`/api/sites/${owner.siteId}/emails/test`, { key: 'eventConfirmed' })
        expect(test.status).toBe(200)
        expect(test.json.to).toBe(owner.email)
        expect((await owner.client.post(`/api/sites/${owner.siteId}/emails/test`, { key: 'eventConfirmed' })).status).toBe(429)
        expect((await owner.client.post(`/api/sites/${owner.siteId}/emails/test`, { key: 'nope' })).status).toBe(400)

        // An event with places, and someone asking for one
        const made = await owner.client.post(`/api/sites/${owner.siteId}/events`, { title: 'Messy play', schedule: 'once' })
        const day = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)
        await owner.client.req('PATCH', `/api/sites/${owner.siteId}/events/${made.json.id}`, { event: { ...made.json.event, places: 4, dates: [{ date: day, start: '10:00', end: '11:00' }] } })
        await owner.client.post(`/api/sites/${owner.siteId}/pages/${made.json.id}/publish`)
        const page = (await owner.client.get(`/api/sites/${owner.siteId}/pages/${made.json.id}`)).json
        const [form] = await sql`select id, fields from forms where id = ${page.blocks.find((b: { type: string }) => b.type === 'form').props.formId}` as { id: string, fields: { id: string, label: string }[] }[]
        const id = (l: string) => form!.fields.find(f => f.label === l)!.id
        const [{ slug }] = await sql`select slug from sites where id = ${owner.siteId}` as { slug: string }[]
        const visitor = new Client(`${slug}.${host}`)
        const to = `jane-${Date.now()}@example.com`
        const sent = await visitor.post(`/api/public/forms/${form!.id}`, { answers: { [id('Your name')]: 'Jane Testperson', [id('Email')]: to }, startedAt: Date.now() - 10_000, page: '/events/messy-play', event: { key: `${day}T10:00`, places: 2 } })
        expect(sent.status).toBe(200)
        const [reply] = await sql`select id from form_replies where form_id = ${form!.id}` as { id: string }[]

        await owner.client.req('PATCH', `/api/sites/${owner.siteId}/replies/${reply!.id}`, { confirmed: true })
        // Confirming again doesn't email them twice
        await owner.client.req('PATCH', `/api/sites/${owner.siteId}/replies/${reply!.id}`, { confirmed: true })
        await owner.client.req('PATCH', `/api/sites/${owner.siteId}/replies/${reply!.id}`, { released: true })

        if (log) {
            const received = await sentTo(to, 'We’ve got your request for Messy play')
            expect(received).toBeTruthy()
            expect(received).toContain('2 places at Messy play')
            expect(received).toContain(`"from":"Test emails`)
            const confirmed = await sentTo(to, 'See you at Messy play, Jane')
            expect(confirmed).toBeTruthy()
            const lines = readFileSync(log, 'utf8').split('\n').filter(l => l.includes(`"to":"${to}"`) && l.includes('See you at Messy play'))
            expect(lines).toHaveLength(1)
            expect(await sentTo(to, 'About your request for Messy play')).toBeTruthy()
        }

        // Other people can't change or test another site's emails
        const other = await newAccount('emails-other')
        expect((await other.client.req('PATCH', `/api/sites/${owner.siteId}`, { emails: {} })).status).toBe(404)
        expect((await other.client.post(`/api/sites/${owner.siteId}/emails/test`, { key: 'eventReceived' })).status).toBe(404)
    })
})
