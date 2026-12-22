import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { cleanUp, makeAdmin, newAccount, sql } from './helpers'

// The limit is one platform setting; keep whatever the dev database had and put it back afterwards
let before: { value: unknown }[] = []
let admin: Awaited<ReturnType<typeof newAccount>>
let someone: Awaited<ReturnType<typeof newAccount>>
beforeAll(async () => {
    before = await sql`select value from platform_settings where key = 'db_budget'` as { value: unknown }[]
    admin = await newAccount('db-admin')
    await makeAdmin(admin.userId)
    someone = await newAccount('db-someone')
})
afterAll(async () => {
    if (before[0]) await sql`update platform_settings set value = ${JSON.stringify(before[0].value)}::jsonb where key = 'db_budget'`
    else await sql`delete from platform_settings where key = 'db_budget'`
    await cleanUp()
})

describe('database cost card', () => {
    it('is for platform admins only', async () => {
        expect((await someone.client.get('/api/admin/db-usage')).status).toBe(404)
        expect((await someone.client.put('/api/admin/db-usage/budget', { amount: 5 })).status).toBe(404)
    })
    it('answers without a Neon key (the card explains how to add one)', async () => {
        const res = await admin.client.get('/api/admin/db-usage')
        expect(res.status).toBe(200)
        expect(res.json).toHaveProperty('setUp')
        expect(res.json).toHaveProperty('budget')
    })
    it('saves a monthly limit, rounds it, and refuses nonsense', async () => {
        expect((await admin.client.put('/api/admin/db-usage/budget', { amount: 'lots' })).status).toBe(400)
        expect((await admin.client.put('/api/admin/db-usage/budget', { amount: -1 })).status).toBe(400)
        const ok = await admin.client.put('/api/admin/db-usage/budget', { amount: 12.345 })
        expect(ok.json).toEqual({ budget: 12.35 })
        expect((await admin.client.get('/api/admin/db-usage')).json.budget).toBe(12.35)
        expect((await admin.client.put('/api/admin/db-usage/budget', { amount: 0 })).json).toEqual({ budget: 0 })
    })
})
