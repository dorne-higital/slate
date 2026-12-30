import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client, cleanUp, newAccount, sql, newId } from './helpers'

let ana: Awaited<ReturnType<typeof newAccount>>
let visitor: Client
let homeId: string
const host = new URL(process.env.TEST_BASE_URL ?? 'http://localhost:3001').host

beforeAll(async () => {
    ana = await newAccount('food')
    const site = await ana.client.get(`/api/sites/${ana.siteId}`)
    visitor = new Client(`${site.json.slug}.${host}`)
    const pages = await ana.client.get(`/api/sites/${ana.siteId}/pages`)
    homeId = pages.json.find((p: { path: string }) => p.path === '/').id
})
afterAll(cleanUp)

/** Puts blocks on the home page and publishes it, then reads the page data a visitor gets */
async function publishHome(blocks: unknown[]) {
    await ana.client.patch(`/api/sites/${ana.siteId}/pages/${homeId}`, { blocks })
    await ana.client.post(`/api/sites/${ana.siteId}/pages/${homeId}/publish`)
    return (await visitor.get('/api/public/page?path=/')).json
}

describe('food and drink menus', () => {
    it('are made, saved clean and shown without hidden items', async () => {
        const made = await ana.client.post(`/api/sites/${ana.siteId}/food-menus`, { name: 'Lunch' })
        expect(made.status).toBe(200)
        expect(made.json.name).toBe('Lunch')
        expect(made.json.footnote).toMatch(/allergies/)

        const saved = await ana.client.put(`/api/sites/${ana.siteId}/food-menus/${made.json.id}`, {
            name: 'Lunch',
            intro: 'Served 12 till 3',
            footnote: '',
            sections: [{ name: 'Mains', items: [
                { name: 'Fish and chips', prices: [{ label: '', price: '16.50' }], allergens: ['fish', 'gluten', 'kryptonite'], diet: [] },
                { name: 'Secret special', prices: [{ label: '', price: '9' }], hidden: true },
                { name: 'Pie', prices: [{ label: '', price: 'ask us' }], soldOut: true }
            ] }]
        })
        expect(saved.status).toBe(200)
        const items = saved.json.sections[0].items
        expect(items[0].prices).toEqual([{ label: '', price: 1650 }])
        expect(items[0].allergens).toEqual(['fish', 'gluten'])
        expect(items[2].prices).toEqual([])
        expect(items[2].soldOut).toBe(true)

        const data = await publishHome([{ id: 'm', type: 'foodMenu', props: { heading: 'Our menu' } }])
        expect(data.foodMenus).toHaveLength(1)
        expect(data.foodMenus[0].sections[0].items.map((i: { name: string }) => i.name)).toEqual(['Fish and chips', 'Pie'])
        expect(JSON.stringify(data)).not.toContain('Secret special')
    })

    it('aren’t sent with pages that don’t show one', async () => {
        const data = await publishHome([{ id: 't', type: 'text', props: { heading: 'Hello' } }])
        expect(data.foodMenus).toEqual([])
    })

    it('can be copied, put in order and deleted', async () => {
        const list = (await ana.client.get(`/api/sites/${ana.siteId}/food-menus`)).json
        const copy = await ana.client.post(`/api/sites/${ana.siteId}/food-menus`, { copyFrom: list[0].id })
        expect(copy.json.name).toBe('Lunch (copy)')
        expect(copy.json.sections[0].items).toHaveLength(3)
        expect(copy.json.sections[0].items[0].id).not.toBe(list[0].sections[0].items[0].id)

        const ordered = await ana.client.post(`/api/sites/${ana.siteId}/food-menus/order`, { ids: [copy.json.id, list[0].id] })
        expect(ordered.json.map((m: { id: string }) => m.id)).toEqual([copy.json.id, list[0].id])

        expect((await ana.client.del(`/api/sites/${ana.siteId}/food-menus/${copy.json.id}`)).status).toBe(200)
        expect((await ana.client.get(`/api/sites/${ana.siteId}/food-menus`)).json).toHaveLength(1)
    })

    it('can’t be seen or changed by someone without access to the site', async () => {
        const eve = await newAccount('food-eve')
        const list = (await ana.client.get(`/api/sites/${ana.siteId}/food-menus`)).json
        expect((await eve.client.get(`/api/sites/${ana.siteId}/food-menus`)).status).toBe(404)
        expect((await eve.client.put(`/api/sites/${ana.siteId}/food-menus/${list[0].id}`, { name: 'Hacked' })).status).toBe(404)
        // Not even through their own site
        expect((await eve.client.put(`/api/sites/${eve.siteId}/food-menus/${list[0].id}`, { name: 'Hacked' })).status).toBe(404)
        expect((await eve.client.del(`/api/sites/${eve.siteId}/food-menus/${list[0].id}`)).status).toBe(404)
    })

    it('need food menus in the client’s agreement to make', async () => {
        const sam = await newAccount('food-starter')
        await sql`update billing_accounts set included = ${JSON.stringify({ sites: 1, pagesPerSite: 20, formsPerSite: 20, peoplePerSite: 5, storageGB: 25, blog: true, foodMenus: false, integrations: 'all' })} where user_id = ${sam.userId}`
        const r = await sam.client.post(`/api/sites/${sam.siteId}/food-menus`, { name: 'Lunch' })
        expect(r.status).toBe(402)
        expect(r.json.statusMessage).toMatch(/aren’t included in your plan/)
    })
})

describe('portfolio pictures', () => {
    let ids: string[] = []
    beforeAll(async () => {
        ids = []
        for (const [i, type] of ['image/jpeg', 'image/jpeg', 'image/png', 'application/pdf'].entries()) {
            const [row] = await sql`insert into media (id, site_id, key, filename, content_type, size) values (${newId()}, ${ana.siteId}, ${`test/${ana.siteId}/${i}-${Date.now()}`}, ${`pic-${i}`}, ${type}, 100) returning id` as { id: string }[]
            ids.push(row!.id)
        }
    })

    it('can be starred and put in categories one at a time', async () => {
        const r = await ana.client.patch(`/api/sites/${ana.siteId}/media/${ids[0]}`, { favourite: true, categories: ['Weddings', 'weddings', '  Portraits '] })
        expect(r.status).toBe(200)
        expect(r.json.favourite).toBe(true)
        expect(r.json.categories).toEqual(['Weddings', 'Portraits'])
    })

    it('can be changed several at a time, without doubling up categories', async () => {
        const add = await ana.client.post(`/api/sites/${ana.siteId}/media/bulk`, { ids: [ids[0], ids[1], ids[2]], addCategory: 'WEDDINGS' })
        expect(add.status).toBe(200)
        const byId = Object.fromEntries(add.json.map((m: { id: string, categories: string[] }) => [m.id, m.categories]))
        expect(byId[ids[0]!]).toEqual(['Weddings', 'Portraits'])
        expect(byId[ids[1]!]).toEqual(['WEDDINGS'])

        const star = await ana.client.post(`/api/sites/${ana.siteId}/media/bulk`, { ids: [ids[1], ids[2]], favourite: true })
        expect(star.json.every((m: { favourite: boolean }) => m.favourite)).toBe(true)
        const out = await ana.client.post(`/api/sites/${ana.siteId}/media/bulk`, { ids: [ids[2]], removeCategory: 'weddings', favourite: false })
        expect(out.json[0].categories).toEqual([])
        expect(out.json[0].favourite).toBe(false)
    })

    it('only changes this site’s pictures', async () => {
        const eve = await newAccount('portfolio-eve')
        const r = await eve.client.post(`/api/sites/${eve.siteId}/media/bulk`, { ids: [ids[0]], favourite: false })
        expect(r.json).toEqual([])
        const [row] = await sql`select favourite from media where id = ${ids[0]}` as { favourite: boolean }[]
        expect(row!.favourite).toBe(true)
        expect((await eve.client.post(`/api/sites/${ana.siteId}/media/bulk`, { ids: [ids[0]], favourite: false })).status).toBe(404)
    })

    it('categories can be renamed and removed across every picture', async () => {
        const renamed = await ana.client.post(`/api/sites/${ana.siteId}/media/categories`, { from: 'weddings', to: 'Weddings 2025' })
        expect(renamed.json.categories).toEqual(['Portraits', 'Weddings 2025'])
        const removed = await ana.client.post(`/api/sites/${ana.siteId}/media/categories`, { from: 'Portraits', to: '' })
        expect(removed.json.categories).toEqual(['Weddings 2025'])
    })

    it('are sent to pages with a Portfolio block: starred or categorised images only', async () => {
        await sql`update media set favourite = true where id = ${ids[3]}`
        const data = await publishHome([{ id: 'p', type: 'portfolio', props: { source: 'favourites' } }])
        const sent = data.portfolio.map((m: { id: string }) => m.id).sort()
        expect(sent).toEqual([ids[0], ids[1]].sort())
        expect(data.portfolio[0]).not.toHaveProperty('filename')
    })
})
