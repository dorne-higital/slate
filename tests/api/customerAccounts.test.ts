import { createHash } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, newAccount, sql } from './helpers'

const host = new URL(process.env.TEST_BASE_URL ?? 'http://localhost:3001').host
const d = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
const hash = (t: string) => createHash('sha256').update(t).digest('hex')
const INCLUDED = { sites: 1, pagesPerSite: 20, formsPerSite: 20, peoplePerSite: 5, storageGB: 25, blog: true, foodMenus: true, integrations: 'all' }

/** A site with an event and customer accounts turned on (Slate's switch and the site's own) */
async function siteWithAccounts(label: string) {
    const owner = await newAccount(label)
    await sql`update billing_accounts set included = ${JSON.stringify({ ...INCLUDED, customerAccounts: true })}::jsonb where user_id = ${owner.userId}`
    await sql`update sites set customers = '{"on":true}'::jsonb where id = ${owner.siteId}`
    const [{ slug }] = await sql`select slug from sites where id = ${owner.siteId}` as { slug: string }[]
    const siteHost = `${slug}.${host}`
    const made = await owner.client.post(`/api/sites/${owner.siteId}/events`, { title: 'Wheel class', schedule: 'once' })
    await owner.client.req('PATCH', `/api/sites/${owner.siteId}/events/${made.json.id}`, {
        event: { ...made.json.event, places: 6, dates: [{ date: d(3), start: '10:00', end: '12:00' }, { date: d(40), start: '10:00', end: '12:00' }] }
    })
    await owner.client.post(`/api/sites/${owner.siteId}/pages/${made.json.id}/publish`)
    const page = await owner.client.get(`/api/sites/${owner.siteId}/pages/${made.json.id}`)
    const formId = page.json.blocks.find((b: { type: string }) => b.type === 'form').props.formId
    const [form] = await sql`select fields from forms where id = ${formId}` as { fields: { id: string, label: string }[] }[]
    const field = (l: string) => form!.fields.find(f => f.label === l)!.id
    const visitor = () => new Client(siteHost)
    const origin = { origin: `http://${siteHost}` }
    const book = (email: string, key: string, places = 1) => visitor().req('POST', `/api/public/forms/${formId}`, {
        answers: { [field('Your name')]: 'Sam Taylor', [field('Email')]: email }, startedAt: Date.now() - 10_000, page: '/events/wheel-class', event: { key, places }
    }, origin)
    /** Signs a new browser in as this email, with a link made here (the real one is only in the email) */
    const signIn = async (email: string) => {
        const c = visitor()
        const token = `test-${Math.random().toString(36).slice(2)}-${Date.now()}`
        await sql`insert into customer_sign_ins (site_id, email, token_hash, expires_at) values (${owner.siteId}, ${email}, ${hash(token)}, now() + interval '30 minutes')`
        const r = await c.req('POST', '/api/public/account/sign-in', { token }, origin)
        return { c, r, token }
    }
    return { owner, siteHost, origin, visitor, book, signIn, eventId: made.json.id as string }
}

describe('customer accounts on a client site', () => {
    afterAll(cleanUp)

    it('stay hidden until both Slate and the site turn them on', async () => {
        const owner = await newAccount('cust-off')
        const [{ slug }] = await sql`select slug from sites where id = ${owner.siteId}` as { slug: string }[]
        const v = new Client(`${slug}.${host}`)
        const ask = () => v.req('POST', '/api/public/account/sign-in-link', { email: 'sam@example.com' }, { origin: `http://${slug}.${host}` })
        expect((await ask()).status).toBe(404)
        // The site's own switch alone isn't enough
        await sql`update sites set customers = '{"on":true}'::jsonb where id = ${owner.siteId}`
        expect((await ask()).status).toBe(404)
        // Nor can the site save it on
        const saved = await owner.client.put(`/api/sites/${owner.siteId}/customers-settings`, { on: true })
        expect(saved.status).toBe(402)
        await sql`update billing_accounts set included = ${JSON.stringify({ ...INCLUDED, customerAccounts: true })}::jsonb where user_id = ${owner.userId}`
        expect((await ask()).status).toBe(200)
    })

    it('send a link to any email, only from the site itself', async () => {
        const s = await siteWithAccounts('cust-link')
        const v = s.visitor()
        const r = await v.req('POST', '/api/public/account/sign-in-link', { email: ' Sam@Example.com ' }, s.origin)
        expect(r.status).toBe(200)
        expect(r.json.email).toBe('sam@example.com')
        const [{ n }] = await sql`select count(*)::int n from customer_sign_ins where site_id = ${s.owner.siteId} and email = 'sam@example.com'` as { n: number }[]
        expect(n).toBe(1)
        expect((await v.req('POST', '/api/public/account/sign-in-link', { email: 'nope' }, s.origin)).status).toBe(400)
        expect((await v.req('POST', '/api/public/account/sign-in-link', { email: 'sam@example.com' }, { origin: 'https://evil.example' })).status).toBe(403)
        // A few at most in half an hour: past that it still says it sent one, but doesn't
        for (let i = 0; i < 4; i++) expect((await v.req('POST', '/api/public/account/sign-in-link', { email: 'sam@example.com' }, s.origin)).status).toBe(200)
        const [{ m }] = await sql`select count(*)::int m from customer_sign_ins where site_id = ${s.owner.siteId} and email = 'sam@example.com'` as { m: number }[]
        expect(m).toBe(3)
    })

    it('sign in with a link, see their bookings, and only on their own site', async () => {
        const s = await siteWithAccounts('cust-in')
        expect((await s.book('Sam.Taylor@Example.com', `${d(3)}T10:00`, 2)).status).toBe(200)
        expect((await s.book('someone.else@example.com', `${d(3)}T10:00`)).status).toBe(200)
        const { c, r, token } = await s.signIn('sam.taylor@example.com')
        expect(r.status).toBe(200)
        expect(c.cookies.get('slate_customer_hi')).toBe('ST')
        const me = await c.get('/api/public/account/me')
        expect(me.status).toBe(200)
        expect(me.json.customer).toMatchObject({ email: 'sam.taylor@example.com', name: 'Sam Taylor' })
        expect(me.json.bookings).toHaveLength(1)
        expect(me.json.bookings[0]).toMatchObject({ event: 'Wheel class', places: 2, state: 'held', upcoming: true, canCancel: true })

        // The link works again while it's fresh (email apps open links to check them first), but not once it's expired
        expect((await s.visitor().req('POST', '/api/public/account/sign-in', { token }, s.origin)).status).toBe(200)
        await sql`insert into customer_sign_ins (site_id, email, token_hash, expires_at) values (${s.owner.siteId}, 'sam.taylor@example.com', ${hash('old-one')}, now() - interval '1 minute')`
        expect((await s.visitor().req('POST', '/api/public/account/sign-in', { token: 'old-one' }, s.origin)).status).toBe(400)

        // Their cookie means nothing on another site
        const other = await siteWithAccounts('cust-other')
        const there = new Client(other.siteHost)
        there.cookies = new Map(c.cookies)
        expect((await there.get('/api/public/account/me')).status).toBe(401)
        expect((await s.visitor().get('/api/public/account/me')).status).toBe(401)
    })

    it('cancel their own bookings before the cut-off, giving the places back', async () => {
        const s = await siteWithAccounts('cust-cancel')
        await s.book('sam@example.com', `${d(40)}T10:00`, 2)
        await s.book('sam@example.com', `${d(3)}T10:00`)
        await s.book('priya@example.com', `${d(40)}T10:00`)
        const { c } = await s.signIn('sam@example.com')
        const [later, soon] = ((await c.get('/api/public/account/me')).json.bookings as { id: string, key: string }[]).sort((a, b) => b.key.localeCompare(a.key))
        const [priyas] = await sql`select id from form_replies where email = 'priya@example.com' and site_id = ${s.owner.siteId}` as { id: string }[]

        expect((await c.req('POST', `/api/public/account/bookings/${priyas!.id}/cancel`, {}, s.origin)).status).toBe(404)
        const done = await c.req('POST', `/api/public/account/bookings/${later!.id}/cancel`, {}, s.origin)
        expect(done.status).toBe(200)
        const [row] = await sql`select event_released, event_cancelled_at from form_replies where id = ${later!.id}` as { event_released: boolean, event_cancelled_at: string | null }[]
        expect(row!.event_released).toBe(true)
        expect(row!.event_cancelled_at).not.toBeNull()
        expect((await c.get('/api/public/account/me')).json.bookings.find((b: { id: string }) => b.id === later!.id)).toMatchObject({ state: 'cancelled', canCancel: false })

        // Inside the cut-off it's up to the site
        await sql`update sites set customers = '{"on":true,"cancelHours":720}'::jsonb where id = ${s.owner.siteId}`
        expect((await c.get('/api/public/account/me')).json.bookings.find((b: { id: string }) => b.id === soon!.id).canCancel).toBe(false)
        expect((await c.req('POST', `/api/public/account/bookings/${soon!.id}/cancel`, {}, s.origin)).status).toBe(409)
    })

    it('keep their details, sign out, and delete their account but not their bookings', async () => {
        const s = await siteWithAccounts('cust-details')
        await s.book('jo@example.com', `${d(40)}T10:00`)
        const { c } = await s.signIn('jo@example.com')
        const saved = await c.req('PUT', '/api/public/account/details', { name: 'Jo Lin', phone: '07700 900123' }, s.origin)
        expect(saved.status).toBe(200)
        expect(c.cookies.get('slate_customer_hi')).toBe('JL')
        expect((await c.req('PUT', '/api/public/account/details', { name: 'Jo', phone: 'call me' }, s.origin)).status).toBe(400)

        expect((await c.req('POST', '/api/public/account/sign-out', {}, s.origin)).status).toBe(200)
        expect((await c.get('/api/public/account/me')).status).toBe(401)

        const again = await s.signIn('jo@example.com')
        expect((await again.c.req('POST', '/api/public/account/delete', {}, s.origin)).status).toBe(200)
        expect((await sql`select 1 from customers where site_id = ${s.owner.siteId}`).length).toBe(0)
        expect((await sql`select 1 from form_replies where site_id = ${s.owner.siteId} and email = 'jo@example.com'`).length).toBe(1)

        // Slate turning it off closes the pages but keeps everything
        const fresh = await s.signIn('jo@example.com')
        await sql`update billing_accounts set included = ${JSON.stringify({ ...INCLUDED, customerAccounts: false })}::jsonb where user_id = ${s.owner.userId}`
        expect((await fresh.c.get('/api/public/account/me')).status).toBe(404)
        expect((await sql`select 1 from customers where site_id = ${s.owner.siteId}`).length).toBe(1)
    })

    it('show in the CMS: list, one customer, notes, sign out everywhere and remove, with viewers only looking', async () => {
        const s = await siteWithAccounts('cust-cms')
        await s.book('sam@example.com', `${d(40)}T10:00`, 2)
        await s.book('sam@example.com', `${d(3)}T10:00`)
        await s.book('nobody@example.com', `${d(3)}T10:00`)
        const { c } = await s.signIn('sam@example.com')
        const jo = await s.signIn('jo@example.com')
        await jo.c.req('PUT', '/api/public/account/details', { name: '=HYPERLINK("x")', phone: '' }, s.origin)

        const list = await s.owner.client.get(`/api/sites/${s.owner.siteId}/customers`)
        expect(list.status).toBe(200)
        expect(list.json.totals).toEqual({ customers: 2, newThisMonth: 2, withUpcoming: 1 })
        const sam = list.json.rows.find((r: { email: string }) => r.email === 'sam@example.com')
        expect(sam).toMatchObject({ name: 'Sam Taylor', bookings: 2, upcoming: 2, next: `${d(3)}T10:00` })
        const csv = await s.owner.client.get(`/api/sites/${s.owner.siteId}/customers?format=csv`)
        expect(csv.text.split('\r\n')[0]).toContain('"Name","Email"')
        expect(csv.text).toContain('sam@example.com')
        // A name that looks like a formula opens as plain text in a spreadsheet
        expect(csv.text).toContain('"\'=HYPERLINK(""x"")"')

        const one = await s.owner.client.get(`/api/sites/${s.owner.siteId}/customers/${sam.id}`)
        expect(one.json).toMatchObject({ email: 'sam@example.com', signedIn: true })
        expect(one.json.bookings).toHaveLength(2)
        expect((await s.owner.client.patch(`/api/sites/${s.owner.siteId}/customers/${sam.id}`, { notes: 'Prefers Saturdays' })).json.notes).toBe('Prefers Saturdays')

        // Events › People links them
        const people = await s.owner.client.get(`/api/sites/${s.owner.siteId}/events/${s.eventId}/people`)
        expect(people.json.filter((p: { customerId: string | null }) => p.customerId === sam.id)).toHaveLength(2)
        expect(people.json.find((p: { email: string }) => p.email === 'nobody@example.com').customerId).toBeNull()

        // A viewer can look but not change anything
        const viewer = await newAccount('cust-viewer')
        const invite = await s.owner.client.post(`/api/sites/${s.owner.siteId}/invites`, { role: 'viewer' })
        expect((await viewer.client.post(`/api/invites/${String(invite.json.url).split("/").pop()}/accept`)).status).toBe(200)
        expect((await viewer.client.get(`/api/sites/${s.owner.siteId}/customers`)).status).toBe(200)
        expect((await viewer.client.patch(`/api/sites/${s.owner.siteId}/customers/${sam.id}`, { notes: 'x' })).status).toBe(403)
        // Another site's owner can't see them at all
        const stranger = await newAccount('cust-stranger')
        expect((await stranger.client.get(`/api/sites/${s.owner.siteId}/customers/${sam.id}`)).status).toBe(404)

        expect((await s.owner.client.post(`/api/sites/${s.owner.siteId}/customers/${sam.id}/sign-out`)).status).toBe(200)
        expect((await c.get('/api/public/account/me')).status).toBe(401)
        expect((await s.owner.client.del(`/api/sites/${s.owner.siteId}/customers/${sam.id}`)).status).toBe(200)
        expect((await s.owner.client.get(`/api/sites/${s.owner.siteId}/customers/${sam.id}`)).status).toBe(404)
        expect((await sql`select 1 from form_replies where site_id = ${s.owner.siteId} and email = 'sam@example.com'`).length).toBe(2)

        // Site settings: saved cleaned; the list stays visible with the site's own switch off
        const saved = await s.owner.client.put(`/api/sites/${s.owner.siteId}/customers-settings`, { on: false, signIn: 'button', cancelHours: 48 })
        expect(saved.json).toEqual({ on: false, signIn: 'button', cancel: true, cancelHours: 48, prefill: true })
        expect((await s.owner.client.get(`/api/sites/${s.owner.siteId}/customers`)).json.on).toBe(false)
    })

    it('sign in straight from the emailed link, with no page to press a button on', async () => {
        const s = await siteWithAccounts('cust-direct')
        const token = `test-${Math.random().toString(36).slice(2)}`
        await sql`insert into customer_sign_ins (site_id, email, token_hash, expires_at) values (${s.owner.siteId}, 'sam@example.com', ${hash(token)}, now() + interval '30 minutes')`
        // The link in the email (the same address as before, so links already sent keep working)
        const c = s.visitor()
        const open = await c.get(`/account/sign-in?t=${token}`)
        expect(open.status).toBe(302)
        expect(open.location).toBe(`/api/public/account/link?t=${token}`)
        const link = await c.get(open.location!)
        expect(link.status).toBe(302)
        expect(link.location).toBe('/account')
        expect(c.cookies.get('slate_customer')).toBeTruthy()
        expect((await c.get('/api/public/account/me')).status).toBe(200)
        // Opened again (or first by an email app checking it): still signs them in while it's fresh
        const again = s.visitor()
        expect((await again.get(`/api/public/account/link?t=${token}`)).location).toBe('/account')
        expect((await again.get('/api/public/account/me')).status).toBe(200)
        // Expired or made up: back to the account page, which says so, and no sign-in
        const late = s.visitor()
        await sql`update customer_sign_ins set expires_at = now() - interval '1 minute' where token_hash = ${hash(token)}`
        const gone = await late.get(`/api/public/account/link?t=${token}`)
        expect(gone.location).toBe('/account?link=expired')
        expect(late.cookies.get('slate_customer')).toBeFalsy()
        expect((await late.get('/api/public/account/link?t=nonsense')).location).toBe('/account?link=expired')
    })

    it('show bookings for an event or date the site took away as cancelled, and let customers clear old ones', async () => {
        const s = await siteWithAccounts('cust-gone')
        await s.book('sam@example.com', `${d(3)}T10:00`)
        await s.book('sam@example.com', `${d(40)}T10:00`)
        const { c } = await s.signIn('sam@example.com')
        const list = async () => (await c.get('/api/public/account/me')).json.bookings as { id: string, key: string, eventCancelled: boolean, canCancel: boolean, canRemove: boolean }[]
        const [soon, later] = await list()
        expect(soon).toMatchObject({ eventCancelled: false, canCancel: true, canRemove: false })

        // The site takes the later date off the event
        const ev = await s.owner.client.get(`/api/sites/${s.owner.siteId}/pages/${s.eventId}`)
        await s.owner.client.req('PATCH', `/api/sites/${s.owner.siteId}/events/${s.eventId}`, { event: { ...ev.json.event, dates: [{ date: d(3), start: '10:00', end: '12:00' }] } })
        await s.owner.client.post(`/api/sites/${s.owner.siteId}/pages/${s.eventId}/publish`)
        expect((await list()).find(b => b.id === later!.id)).toMatchObject({ eventCancelled: true, canCancel: false, canRemove: true })

        // A booking that's still on can't be cleared away, only cancelled
        const remove = (id: string, client = c) => client.req('POST', `/api/public/account/bookings/${id}/remove`, {}, s.origin)
        expect((await remove(soon!.id)).status).toBe(409)
        expect((await remove(later!.id)).status).toBe(200)
        expect((await list()).map(b => b.id)).toEqual([soon!.id])
        // Someone else's booking: not found
        const other = await s.signIn('priya@example.com')
        expect((await remove(soon!.id, other.c)).status).toBe(404)

        // The site deletes the whole event: the booking left says so, and can be cleared
        expect((await s.owner.client.del(`/api/sites/${s.owner.siteId}/pages/${s.eventId}`)).status).toBe(200)
        expect((await list())[0]).toMatchObject({ id: soon!.id, eventCancelled: true, canCancel: false, canRemove: true })
        expect((await remove(soon!.id)).status).toBe(200)
        expect(await list()).toEqual([])
        // The site still has both replies
        expect((await sql`select 1 from form_replies where site_id = ${s.owner.siteId} and email = 'sam@example.com'`).length).toBe(2)
    })
})
