import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { cleanUp, Client, makeAdmin, newAccount, sql } from './helpers'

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
    await cleanUp()
})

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
})
