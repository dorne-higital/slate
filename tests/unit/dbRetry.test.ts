import { describe, expect, it } from 'vitest'
import { onlyReads, retryingFetch } from '../../server/utils/dbRetry'

const body = (q: string) => JSON.stringify({ query: q, params: [] })
const ok = () => new Response('{}', { status: 200 })
const bad = () => new Response('error code: 520', { status: 520 })

function fake(results: (() => Response | Error)[]) {
    let calls = 0
    const fn = (async () => {
        const r = results[Math.min(calls++, results.length - 1)]!()
        if (r instanceof Error) throw r
        return r
    }) as unknown as typeof fetch
    return { fn, calls: () => calls }
}

describe('database retries', () => {
    it('knows reads from writes', () => {
        expect(onlyReads(body('select "id" from "sites" where "id" = $1'))).toBe(true)
        expect(onlyReads(body('with x as (select 1) select * from x'))).toBe(true)
        expect(onlyReads(JSON.stringify({ queries: [{ query: 'select 1' }, { query: 'select 2' }] }))).toBe(true)
        expect(onlyReads(body('insert into "posts" values ($1)'))).toBe(false)
        expect(onlyReads(body('update "sites" set "name" = $1'))).toBe(false)
        expect(onlyReads(body('with x as (delete from y returning *) select * from x'))).toBe(false)
        expect(onlyReads(JSON.stringify({ queries: [{ query: 'select 1' }, { query: 'delete from y' }] }))).toBe(false)
        expect(onlyReads('not json')).toBe(false)
        expect(onlyReads(undefined)).toBe(false)
    })

    it('tries a read again after a 520 and returns the good answer', async () => {
        const f = fake([bad, ok])
        const res = await retryingFetch(f.fn, [0, 0])('https://db', { method: 'POST', body: body('select 1') })
        expect(res.status).toBe(200)
        expect(f.calls()).toBe(2)
    })

    it('tries a read again after a dropped connection', async () => {
        const f = fake([() => new Error('network'), ok])
        const res = await retryingFetch(f.fn, [0, 0])('https://db', { method: 'POST', body: body('select 1') })
        expect(res.status).toBe(200)
    })

    it('tries a read again when the database was shutting down or starting up (Neon suspending or restarting)', async () => {
        const pg = (code: string, message: string, status = 400) => () => new Response(JSON.stringify({ message, code, severity: 'FATAL' }), { status })
        for (const answer of [pg('57P01', 'server shutting down'), pg('57P03', 'the database system is starting up', 500), pg('', 'terminating connection due to administrator command')]) {
            const f = fake([answer, ok])
            const res = await retryingFetch(f.fn, [0, 0])('https://db', { method: 'POST', body: body('select 1') })
            expect(res.status).toBe(200)
            expect(f.calls()).toBe(2)
        }
        // A mistake in the query itself is answered straight away
        const f = fake([pg('42P01', 'relation "nope" does not exist'), ok])
        const res = await retryingFetch(f.fn, [0, 0])('https://db', { method: 'POST', body: body('select * from nope') })
        expect(res.status).toBe(400)
        expect(f.calls()).toBe(1)
        expect((await res.json()).code).toBe('42P01')
    })

    it('gives up after three tries and passes the last answer on', async () => {
        const f = fake([bad])
        const res = await retryingFetch(f.fn, [0, 0])('https://db', { method: 'POST', body: body('select 1') })
        expect(res.status).toBe(520)
        expect(f.calls()).toBe(3)
    })

    it('never repeats a write', async () => {
        const f = fake([bad, ok])
        const res = await retryingFetch(f.fn, [0, 0])('https://db', { method: 'POST', body: body('insert into x values (1)') })
        expect(res.status).toBe(520)
        expect(f.calls()).toBe(1)
    })

    it('does not repeat an ordinary error like a bad query', async () => {
        const f = fake([() => new Response('{}', { status: 400 }), ok])
        const res = await retryingFetch(f.fn, [0, 0])('https://db', { method: 'POST', body: body('select 1') })
        expect(res.status).toBe(400)
        expect(f.calls()).toBe(1)
    })
})
