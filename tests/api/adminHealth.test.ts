import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { cleanUp, makeAdmin, newAccount } from './helpers'

let admin: Awaited<ReturnType<typeof newAccount>>
let someone: Awaited<ReturnType<typeof newAccount>>
beforeAll(async () => {
    admin = await newAccount('health-admin')
    await makeAdmin(admin.userId)
    someone = await newAccount('health-someone')
})
afterAll(cleanUp)

describe('admin health line', () => {
    it('is for platform admins only', async () => {
        expect((await someone.client.get('/api/admin/health')).status).toBe(404)
    })
    it('answers every check in order, each with a level, even when a service isn’t set up here', async () => {
        const res = await admin.client.get('/api/admin/health?fresh=1')
        expect(res.status).toBe(200)
        expect(res.json.checks.map((c: { key: string }) => c.key)).toEqual(['deploy', 'payments', 'database', 'email', 'errors', 'backups', 'domains'])
        for (const c of res.json.checks) {
            expect(['ok', 'warn', 'bad', 'unknown']).toContain(c.level)
            expect(c.text).toBeTruthy()
        }
        expect(['ok', 'warn', 'bad']).toContain(res.json.level)
    })
})
