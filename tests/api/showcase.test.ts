import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { cleanUp, Client, makeAdmin, newAccount, sql, testEmail, TURNSTILE_TEST_TOKEN } from './helpers'

// The showcase list is one platform setting; keep whatever the dev database had and put it back afterwards
let before: unknown[] | undefined
let admin: Awaited<ReturnType<typeof newAccount>>
beforeAll(async () => {
    before = await sql`select value from platform_settings where key = 'showcase'`
    admin = await newAccount('show-admin')
    await makeAdmin(admin.userId)
})
afterAll(async () => {
    const old = (before as { value: unknown }[] | undefined)?.[0]?.value
    await admin.client.put('/api/admin/showcase', { list: old ?? [] })
    if (!old) await sql`delete from platform_settings where key = 'showcase'`
    for (const email of applied) {
        const [u] = await sql`select id from "user" where email = ${email}` as { id: string }[]
        if (u) {
            await sql`delete from sites where billing_user_id = ${u.id}`
            await sql`delete from "user" where id = ${u.id}`
        }
        await sql`delete from applications where email = ${email}`
    }
    await cleanUp()
})
const applied: string[] = []

const host = new URL(process.env.TEST_BASE_URL ?? 'http://localhost:3001').host
const entry = (siteId: string, kind: string) => ({ siteId, kind, blurb: `A ${kind} look`, image: 'https://images.example.com/shot.jpg' })

describe('showcase demos', () => {
    it('only platform admins can set the list', async () => {
        const nosy = await newAccount('show-nosy')
        expect((await nosy.client.put('/api/admin/showcase', { list: [] })).status).toBe(404)
    })

    it('shows live demos on the front page in order, and leaves out deleted or offline ones', async () => {
        const cafe = await newAccount('show-cafe')
        const gone = await newAccount('show-gone')
        const off = await newAccount('show-off')
        await sql`update sites set deleted_at = now() where id = ${gone.siteId}`
        await sql`update sites set offline = true where id = ${off.siteId}`
        const r = await admin.client.put('/api/admin/showcase', { list: [entry(cafe.siteId, 'Café'), entry(gone.siteId, 'Gone'), entry(off.siteId, 'Off')] })
        expect(r.status, r.text).toBe(200)
        const cards = await new Client().get('/api/marketing/showcase')
        expect(cards.status).toBe(200)
        expect(cards.json.map((c: { kind: string }) => c.kind)).toEqual(['Café'])
        const [{ name, slug }] = await sql`select name, slug from sites where id = ${cafe.siteId}` as { name: string, slug: string }[]
        expect(cards.json[0]).toMatchObject({ name, slug, blurb: 'A Café look', image: 'https://images.example.com/shot.jpg' })
        expect(cards.json[0].url).toContain(slug)
        expect(cards.json[0].siteId).toBeUndefined()
    })

    it('marks a demo site’s pages so they carry the Make it yours button, and only demo sites', async () => {
        const demo = await newAccount('show-demo')
        const plain = await newAccount('show-plain')
        await admin.client.put('/api/admin/showcase', { list: [entry(demo.siteId, 'Studio')] })
        const slugOf = async (id: string) => ((await sql`select slug from sites where id = ${id}`)[0] as { slug: string }).slug
        const page = async (id: string) => (await new Client(`${await slugOf(id)}.${host}`).get('/api/public/page?path=/')).json
        const d = await page(demo.siteId)
        expect(d.site.showcase).toMatchObject({ slug: await slugOf(demo.siteId) })
        expect(d.site.showcase.makeItYours).toMatch(new RegExp(`/\\?demo=${await slugOf(demo.siteId)}$`))
        expect((await page(plain.siteId)).site.showcase).toBeNull()
    })

    it('a site made from an application that liked a demo takes the demo’s design, but keeps its own words and never the demo’s logo', async () => {
        const demo = await newAccount('show-design')
        const demoTheme = { primary: '#aa0000', headingFont: 'Fraunces', headerStyle: 'centred', footerStyle: 'columns', headerMode: 'overlay', logo: '/media/demo/logo.png', favicon: '/media/demo/icon.png' }
        const hero = { id: 'demo-hero', type: 'hero', props: { layout: 'photo', height: 'tall', heading: 'Demo words', imageUrl: 'https://images.example.com/demo-hero.jpg', imageAlt: 'A demo counter', sectionBg: 'dark' } }
        await sql`update sites set theme = ${JSON.stringify(demoTheme)}::jsonb where id = ${demo.siteId}`
        await sql`update pages set blocks = ${JSON.stringify([hero])}::jsonb, published_blocks = ${JSON.stringify([hero])}::jsonb where site_id = ${demo.siteId} and path = '/'`
        // Its inner pages open with a plain page header, which is what their inner pages should take
        const header = { id: 'demo-header', type: 'hero', props: { layout: 'left', height: 'normal', heading: 'About the demo', imageUrl: '', sectionBg: 'soft' } }
        await sql`insert into pages (site_id, title, path, position, status, blocks, published_blocks) values (${demo.siteId}, 'About', '/about', 5, 'published', ${JSON.stringify([header])}::jsonb, ${JSON.stringify([header])}::jsonb)`
        const [{ slug }] = await sql`select slug from sites where id = ${demo.siteId}` as { slug: string }[]
        await admin.client.put('/api/admin/showcase', { list: [entry(demo.siteId, 'Café')] })

        const email = testEmail('show-applicant')
        applied.push(email)
        const r = await new Client().post('/api/public/apply', {
            name: 'Dave Price', email, phone: '07700 900123', business: `Dave Price Plumbing ${Date.now()}`, sector: 'plumber', sectorOther: '', town: 'Chester',
            website: '', about: 'Boilers and bathrooms.', pages: ['Home', 'Services', 'Contact'], domain: 'want', domainName: '', plan: 'business', extra: '',
            palette: 'custom', theme: { primary: '#123456', accent: '#E8A33A', headingFont: 'Inter', bodyFont: 'Inter', corners: 'round' }, colours: '', logo: 'no', turnstile: TURNSTILE_TEST_TOKEN
        })
        expect(r.status, r.text).toBe(200)
        const [app] = await sql`select id, business from applications where email = ${email}` as { id: string, business: string }[]
        await sql`update applications set answers = answers || ${JSON.stringify({ demo: slug })}::jsonb where id = ${app!.id}`

        const made = await admin.client.post(`/api/admin/applications/${app!.id}/create`, {})
        expect(made.status, made.text).toBe(200)
        const [site] = await sql`select theme from sites where id = ${made.json.siteId}` as { theme: Record<string, unknown> }[]
        expect(site!.theme).toMatchObject({ primary: '#AA0000', headingFont: 'Fraunces', headerStyle: 'centred', footerStyle: 'columns' })
        expect(site!.theme.logo).toBeUndefined()
        expect(site!.theme.favicon).toBeUndefined()
        // Their inner pages now open with plain words, so the header isn't laid over the page
        expect(site!.theme.headerMode).toBe('normal')
        const [home] = await sql`select published_blocks from pages where site_id = ${made.json.siteId} and path = '/'` as { published_blocks: { type: string, props: Record<string, unknown> }[] }[]
        const myHero = home!.published_blocks.find(b => b.type === 'hero')!
        expect(myHero.props).toMatchObject({ layout: 'photo', height: 'tall', sectionBg: 'dark' })
        expect(myHero.props.heading).not.toBe('Demo words')
        // Inner pages take the demo's inner page header, not its home page photo
        const inner = await sql`select path, published_blocks from pages where site_id = ${made.json.siteId} and path <> '/' and kind = 'page'` as { path: string, published_blocks: { type: string, props: Record<string, unknown> }[] }[]
        const innerHero = inner.flatMap(p => p.published_blocks).find(b => b.type === 'hero')
        expect(innerHero!.props).toMatchObject({ layout: 'left', sectionBg: 'soft' })
    })
})
