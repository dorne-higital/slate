import { afterAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, newAccount, sql } from './helpers'

const host = new URL(process.env.TEST_BASE_URL ?? 'http://localhost:3001').host

describe('events', () => {
    afterAll(cleanUp)

    it('makes an event page with an enquiry form, and enquiries take places until a date is full', async () => {
        const owner = await newAccount('events')
        const made = await owner.client.post(`/api/sites/${owner.siteId}/events`, { title: 'Toddler play', schedule: 'repeat' })
        expect(made.status).toBe(200)
        expect(made.json.path).toBe('/events/toddler-play')
        expect(made.json.event.schedule).toBe('repeat')

        // A repeating event: every day for the next fortnight at 9am and 10:30am, 2 places each, with tomorrow off
        const d = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
        const saved = await owner.client.req('PATCH', `/api/sites/${owner.siteId}/events/${made.json.id}`, {
            event: { ...made.json.event, places: 2, price: '£6', repeat: { days: [0, 1, 2, 3, 4, 5, 6], times: [{ start: '09:00', end: '10:30' }, { start: '10:30', end: '12:00' }], from: d(1), until: d(14), skip: [d(1)] } }
        })
        expect(saved.status).toBe(200)
        expect(saved.json.event.places).toBe(2)
        expect(saved.json.next.date).toBe(d(2))
        expect(saved.json.upcomingCount).toBe(26)

        // Its page starts with an Event header block, an About block and a Form block using the site's new "Event enquiry" form
        const page = await owner.client.get(`/api/sites/${owner.siteId}/pages/${made.json.id}`)
        expect(page.json.kind).toBe('event')
        expect(page.json.blocks.map((b: { type: string }) => b.type)).toEqual(['eventHeader', 'text', 'form'])
        expect(page.json.blocks[0].props).toMatchObject({ style: 'split', showPlaces: 'show', buttonLabel: 'Register your interest' })
        const formBlock = page.json.blocks.find((b: { type: string }) => b.type === 'form')
        expect(formBlock.props.sectionAnchor).toBe('enquire')
        const [form] = await sql`select id, fields from forms where id = ${formBlock.props.formId}` as { id: string, fields: { id: string, label: string }[] }[]
        expect(form).toBeTruthy()
        // Events stay out of the Pages list
        expect((await owner.client.get(`/api/sites/${owner.siteId}/pages`)).json.some((p: { id: string }) => p.id === made.json.id)).toBe(false)

        // Drafts aren't on the site; once published, the page and event blocks get the dates
        const [{ slug }] = await sql`select slug from sites where id = ${owner.siteId}` as { slug: string }[]
        const visitor = new Client(`${slug}.${host}`)
        expect((await visitor.get('/api/public/page?path=/events/toddler-play')).status).toBe(404)
        expect((await owner.client.post(`/api/sites/${owner.siteId}/pages/${made.json.id}/publish`)).status).toBe(200)
        const live = await visitor.get('/api/public/page?path=/events/toddler-play')
        expect(live.status).toBe(200)
        expect(live.json.page.event.upcoming[0]).toMatchObject({ key: `${d(2)}T09:00`, left: 2 })

        const name = form!.fields.find(f => f.label === 'Your name')!.id
        const email = form!.fields.find(f => f.label === 'Email')!.id
        const send = (key: string, places: number, who = 'Jane Testperson') => visitor.post(`/api/public/forms/${form!.id}`, {
            answers: { [name]: who, [email]: 'jane@example.com' }, startedAt: Date.now() - 10_000, page: '/events/toddler-play', event: { key, places }
        })
        const key = `${d(2)}T09:00`
        expect((await send(`${d(1)}T09:00`, 1)).status).toBe(400) // the day off
        expect((await send(key, 3)).status).toBe(409) // more than there are
        expect((await send(key, 2)).status).toBe(200)
        const full = await send(key, 1, 'Sam Testperson')
        expect(full.status).toBe(409)
        expect(full.json.statusMessage).toContain('full')

        // The reply says which event and date, and holds its places
        const [reply] = await sql`select id, data, event_key, event_places from form_replies where form_id = ${form!.id}` as { id: string, data: Record<string, string>, event_key: string, event_places: number }[]
        expect(reply).toMatchObject({ event_key: key, event_places: 2 })
        expect(reply!.data).toMatchObject({ Event: 'Toddler play', Places: '2' })
        expect(reply!.data.Date).toContain('9:00–10:30am')
        expect((await visitor.get('/api/public/page?path=/events/toddler-play')).json.page.event.upcoming[0].left).toBe(0)
        const listed = (await owner.client.get(`/api/sites/${owner.siteId}/events`)).json[0]
        expect(listed.fullCount).toBe(1)
        expect(listed.taken[key]).toBe(2)

        // The People list shows them on their date, held until confirmed
        const peopleUrl = `/api/sites/${owner.siteId}/events/${made.json.id}/people`
        let people = (await owner.client.get(peopleUrl)).json
        expect(people).toHaveLength(1)
        expect(people[0]).toMatchObject({ replyId: reply!.id, key, name: 'Jane Testperson', email: 'jane@example.com', places: 2, status: 'held' })
        expect(people[0].dateLabel).toContain('9:00–10:30am')
        const confirmed = await owner.client.req('PATCH', `/api/sites/${owner.siteId}/replies/${reply!.id}`, { confirmed: true })
        expect(confirmed.json.event).toEqual({ key, places: 2, released: false, confirmed: true })
        expect((await owner.client.get(peopleUrl)).json[0].status).toBe('confirmed')
        // A confirmed place still counts
        expect((await visitor.get('/api/public/page?path=/events/toddler-play')).json.page.event.upcoming[0].left).toBe(0)

        // Giving the places back frees the date again, and undoes the confirmation
        const back = await owner.client.req('PATCH', `/api/sites/${owner.siteId}/replies/${reply!.id}`, { released: true })
        expect(back.json.event).toEqual({ key, places: 2, released: true, confirmed: false })
        expect((await visitor.get('/api/public/page?path=/events/toddler-play')).json.page.event.upcoming[0].left).toBe(2)
        people = (await owner.client.get(peopleUrl)).json
        expect(people[0].status).toBe('released')

        // Holding it again needs room: once someone else takes the date, it can't be held again
        expect((await send(key, 1, 'Sam Testperson')).status).toBe(200)
        const again = await owner.client.req('PATCH', `/api/sites/${owner.siteId}/replies/${reply!.id}`, { released: false })
        expect(again.status).toBe(409)
        expect(again.json.statusMessage).toContain('1 place left')
        expect((await owner.client.get(peopleUrl)).json).toHaveLength(2)

        // An Upcoming events block on another page gets the dates, soonest first
        const home = (await owner.client.get(`/api/sites/${owner.siteId}/pages`)).json.find((p: { path: string }) => p.path === '/')
        const homePage = (await owner.client.get(`/api/sites/${owner.siteId}/pages/${home.id}`)).json
        await owner.client.req('PATCH', `/api/sites/${owner.siteId}/pages/${home.id}`, { blocks: [...homePage.blocks, { type: 'eventList', props: {} }] })
        await owner.client.post(`/api/sites/${owner.siteId}/pages/${home.id}/publish`)
        const homeLive = await visitor.get('/api/public/page?path=/')
        expect(homeLive.json.events.length).toBe(26)
        expect(homeLive.json.events[0]).toMatchObject({ title: 'Toddler play', price: '£6', key, left: 1 })

        // Other sites can't see or change it
        const other = await newAccount('events-other')
        expect((await other.client.req('PATCH', `/api/sites/${owner.siteId}/events/${made.json.id}`, { title: 'Mine now' })).status).toBe(404)
        expect((await other.client.get(`/api/sites/${owner.siteId}/events/${made.json.id}/people`)).status).toBe(404)
        expect((await other.client.req('DELETE', `/api/sites/${other.siteId}/events/${made.json.id}`)).status).toBe(404)
    })
})
