import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { cleanUp, makeAdmin, newAccount, sql } from './helpers'

let admin: Awaited<ReturnType<typeof newAccount>>
let someone: Awaited<ReturnType<typeof newAccount>>
let before: { value: unknown } | undefined
const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10)

beforeAll(async () => {
    [before] = await sql<{ value: unknown }>`select value from platform_settings where key = 'admin_reminders'`
    await sql`delete from platform_settings where key = 'admin_reminders'`
    admin = await newAccount('reminders-admin')
    await makeAdmin(admin.userId)
    someone = await newAccount('reminders-someone')
})
afterAll(async () => {
    await sql`delete from platform_settings where key = 'admin_reminders'`
    if (before) await sql`insert into platform_settings (key, value) values ('admin_reminders', ${JSON.stringify(before.value)})`
    await cleanUp()
})

describe('admin reminders', () => {
    it('are for platform admins only', async () => {
        expect((await someone.client.get('/api/admin/reminders')).status).toBe(404)
        expect((await someone.client.post('/api/admin/reminders', { text: 'x', showFrom: day(0) })).status).toBe(404)
    })

    it('wait until their date, then show until they are done', async () => {
        expect((await admin.client.get('/api/admin/reminders')).json).toEqual({ due: [], upcoming: [] })
        const bad = await admin.client.post('/api/admin/reminders', { text: '', showFrom: day(1) })
        expect(bad.status).toBe(400)
        expect(bad.json.statusMessage).toBe('Write what the reminder should say.')

        await admin.client.post('/api/admin/reminders', { text: 'Later on', showFrom: day(10) })
        const added = await admin.client.post('/api/admin/reminders', { text: 'Cancel Neon', link: 'console.neon.tech', showFrom: day(-1) })
        expect(added.status).toBe(200)
        expect(added.json.due).toHaveLength(1)
        expect(added.json.due[0]).toMatchObject({ text: 'Cancel Neon', link: 'https://console.neon.tech', showFrom: day(-1) })
        expect(added.json.upcoming.map((r: { text: string }) => r.text)).toEqual(['Later on'])

        const later = added.json.upcoming[0]
        const moved = await admin.client.put(`/api/admin/reminders/${later.id}`, { text: 'Sooner now', link: '', showFrom: day(0) })
        expect(moved.json.due.map((r: { text: string }) => r.text)).toEqual(['Cancel Neon', 'Sooner now'])
        expect((await someone.client.put(`/api/admin/reminders/${later.id}`, { text: 'x', showFrom: day(0) })).status).toBe(404)

        const done = await admin.client.del(`/api/admin/reminders/${added.json.due[0].id}`)
        expect(done.json).toMatchObject({ due: [{ text: 'Sooner now' }], upcoming: [] })
        expect((await admin.client.put('/api/admin/reminders/not-there', { text: 'x', showFrom: day(0) })).status).toBe(404)
    })
})
