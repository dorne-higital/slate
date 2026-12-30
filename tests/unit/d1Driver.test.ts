import { describe, expect, it } from 'vitest'
import { checkD1Limits, isReadSql, withD1Retry } from '../../server/utils/d1'

// A pretend D1 binding: each statement call takes the next answer (an Error throws)
function fakeD1(answers: (unknown | Error)[]) {
    const calls: string[] = []
    let i = 0
    const next = async () => {
        const a = answers[Math.min(i++, answers.length - 1)]
        if (a instanceof Error) throw a
        return a
    }
    const stmt = (sql: string): any => ({
        sql,
        bind: (..._args: unknown[]) => stmt(sql),
        all: () => { calls.push(`all ${sql}`); return next() },
        raw: () => { calls.push(`raw ${sql}`); return next() },
        first: () => { calls.push(`first ${sql}`); return next() },
        run: () => { calls.push(`run ${sql}`); return next() }
    })
    const db: any = {
        prepare: (sql: string) => stmt(sql),
        batch: (list: { sql: string }[]) => { calls.push(`batch ${list.map(s => s.sql).join('; ')}`); return next() },
        exec: (sql: string) => { calls.push(`exec ${sql}`); return next() }
    }
    return { db, calls }
}

describe('the D1 driver', () => {
    it('knows reads from writes', () => {
        expect(isReadSql('select "id" from "sites" where "id" = ?')).toBe(true)
        expect(isReadSql('with x as (select 1) select * from x')).toBe(true)
        expect(isReadSql('insert into "posts" values (?)')).toBe(false)
        expect(isReadSql('update "sites" set "name" = ?')).toBe(false)
        expect(isReadSql('with x as (delete from y returning *) select * from x')).toBe(false)
        expect(isReadSql('select * from x; delete from y')).toBe(false)
    })

    it('refuses what D1 would refuse: more than 100 values, or a statement over 100 KB', () => {
        expect(() => checkD1Limits('select ?', Array(100).fill(1))).not.toThrow()
        expect(() => checkD1Limits('select ?', Array(101).fill(1))).toThrow(/101 values/)
        expect(() => checkD1Limits(`select '${'x'.repeat(100_001)}'`, [])).toThrow(/100 KB/)
    })

    it('tries a read again when D1 drops for a moment, and returns the good answer', async () => {
        const { db, calls } = fakeD1([new Error('D1_ERROR: Network connection lost.'), { results: [{ n: 1 }] }])
        const res = await withD1Retry(db, [0, 0]).prepare('select 1 n').bind().all()
        expect(res).toEqual({ results: [{ n: 1 }] })
        expect(calls).toHaveLength(2)
    })

    it('tries reads in raw and first too, and a batch of only reads', async () => {
        for (const method of ['raw', 'first'] as const) {
            const { db, calls } = fakeD1([new Error('D1_ERROR: internal error'), [[1]]])
            await withD1Retry(db, [0, 0]).prepare('select 1').bind()[method]()
            expect(calls).toHaveLength(2)
        }
        const { db, calls } = fakeD1([new Error('Network connection lost'), [{ results: [] }]])
        const d = withD1Retry(db, [0, 0])
        await d.batch([d.prepare('select 1'), d.prepare('select 2')])
        expect(calls).toHaveLength(2)
    })

    it('never repeats a write, which may already have saved', async () => {
        const { db, calls } = fakeD1([new Error('Network connection lost'), { success: true }])
        await expect(withD1Retry(db, [0, 0]).prepare('insert into x values (?)').bind(1).run()).rejects.toThrow('Network connection lost')
        expect(calls).toHaveLength(1)
        const b = fakeD1([new Error('Network connection lost'), []])
        const d = withD1Retry(b.db, [0, 0])
        await expect(d.batch([d.prepare('select 1'), d.prepare('delete from y')])).rejects.toThrow()
        expect(b.calls).toHaveLength(1)
    })

    it('passes a mistake in the query straight on, and gives up after three tries', async () => {
        const bad = fakeD1([new Error('D1_ERROR: no such table: nope'), {}])
        await expect(withD1Retry(bad.db, [0, 0]).prepare('select * from nope').bind().all()).rejects.toThrow('no such table')
        expect(bad.calls).toHaveLength(1)
        const down = fakeD1([new Error('Network connection lost')])
        await expect(withD1Retry(down.db, [0, 0]).prepare('select 1').bind().all()).rejects.toThrow()
        expect(down.calls).toHaveLength(3)
    })
})
