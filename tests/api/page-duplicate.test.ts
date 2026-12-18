import { afterAll, describe, expect, it } from 'vitest'
import { cleanUp, newAccount, sql } from './helpers'

describe('duplicating a page', () => {
    afterAll(cleanUp)

    it('copies the draft content into a new draft page with the new title, under the chosen parent', async () => {
        const owner = await newAccount('dupe')
        const parent = await owner.client.post(`/api/sites/${owner.siteId}/pages`, { title: 'Treatments' })
        const source = await owner.client.post(`/api/sites/${owner.siteId}/pages`, { title: 'Brows', parentId: parent.json.id })
        await sql`update pages set seo_description = 'Brow shaping', status = 'published', published_blocks = blocks where id = ${source.json.id}`

        const dupe = await owner.client.post(`/api/sites/${owner.siteId}/pages/${source.json.id}/duplicate`, { title: 'Lashes', parentId: parent.json.id })
        expect(dupe.status).toBe(200)
        const [src] = await sql`select blocks from pages where id = ${source.json.id}` as { blocks: { id: string, type: string, props: unknown }[] }[]
        const [copy] = await sql`select title, path, status, parent_id, blocks, published_blocks, seo_description from pages where id = ${dupe.json.id}` as Record<string, unknown>[]
        expect(copy).toMatchObject({ title: 'Lashes', path: '/treatments/lashes', status: 'draft', parent_id: parent.json.id, published_blocks: null, seo_description: 'Brow shaping' })
        const blocks = copy!.blocks as typeof src.blocks
        expect(blocks.map(b => [b.type, b.props])).toEqual(src!.blocks.map(b => [b.type, b.props]))
        expect(blocks[0]!.id).not.toBe(src!.blocks[0]!.id)

        // Same title again gets its own address
        const again = await owner.client.post(`/api/sites/${owner.siteId}/pages/${source.json.id}/duplicate`, { title: 'Lashes', parentId: parent.json.id })
        const [p2] = await sql`select path from pages where id = ${again.json.id}` as { path: string }[]
        expect(p2!.path).toBe('/treatments/lashes-2')

        expect((await owner.client.post(`/api/sites/${owner.siteId}/pages/${source.json.id}/duplicate`, { title: ' ' })).status).toBe(400)
        // Someone else's site: not found
        const other = await newAccount('dupe2')
        expect((await other.client.post(`/api/sites/${other.siteId}/pages/${source.json.id}/duplicate`, { title: 'X' })).status).toBe(404)
        expect((await other.client.post(`/api/sites/${owner.siteId}/pages/${source.json.id}/duplicate`, { title: 'X' })).status).toBe(404)
    })
})
