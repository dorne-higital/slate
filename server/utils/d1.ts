// Slate's database is Cloudflare D1 (SQLite). Two things here:
// - D1 now and then drops a query for a moment ("Network connection lost", an internal error while it moves). Reads are
//   tried again; writes are not, because the first try may already have saved.
// - Locally the database is a plain SQLite file, which allows more than D1 does. checkD1Limits makes the local driver
//   refuse the same things D1 refuses, so a query that would break live breaks in tests first.

const TRANSIENT = /network connection lost|internal error|storage caused object to be reset|object to be reset|reset because its code was updated|overloaded|transient issue|timed out|timeout/i

/** D1's limits: bound values per query and statement size */
export const D1_MAX_VALUES = 100
const D1_MAX_STATEMENT_BYTES = 100_000

/** True when the statement only reads, so asking again can't save anything twice */
export function isReadSql(sql: string): boolean {
    if (sql.includes(';') && sql.trim().replace(/;\s*$/, '').includes(';')) return false
    return /^\s*(select|with\s[\s\S]*?\)\s*select)\b/i.test(sql) && !/\b(insert|update|delete|replace)\b/i.test(sql)
}

/** Throws what D1 would say about a query that's too big for it */
export function checkD1Limits(sql: string, args: readonly unknown[]) {
    if (args.length > D1_MAX_VALUES) {
        throw new Error(`D1 allows ${D1_MAX_VALUES} values in one query and this has ${args.length} values. Split it into smaller queries.`)
    }
    if (new TextEncoder().encode(sql).length > D1_MAX_STATEMENT_BYTES) {
        throw new Error('D1 allows statements up to 100 KB. Split this one into smaller queries.')
    }
}

interface D1Stmt { bind: (...args: unknown[]) => D1Stmt, all: () => Promise<unknown>, raw: (o?: unknown) => Promise<unknown>, first: (c?: string) => Promise<unknown>, run: () => Promise<unknown> }
interface D1Like { prepare: (sql: string) => D1Stmt, batch: (list: D1Stmt[]) => Promise<unknown>, [k: string]: unknown }

async function tries<T>(read: boolean, waits: number[], go: () => Promise<T>): Promise<T> {
    for (let i = 0; ; i++) {
        try {
            return await go()
        } catch (e) {
            if (!read || i >= waits.length || !TRANSIENT.test(String((e as Error)?.message ?? e))) throw e
            await new Promise(r => setTimeout(r, waits[i]))
        }
    }
}

// Each wrapped statement remembers its SQL and the real statement under it, for batch
const REAL = Symbol('d1-real')
const SQL = Symbol('d1-sql')

function wrapStmt(real: D1Stmt, sql: string, waits: number[]): D1Stmt {
    const read = isReadSql(sql)
    const w: D1Stmt & { [REAL]: D1Stmt, [SQL]: string } = {
        [REAL]: real,
        [SQL]: sql,
        bind: (...args) => wrapStmt(real.bind(...args), sql, waits),
        all: () => tries(read, waits, () => real.all()),
        raw: o => tries(read, waits, () => real.raw(o)),
        first: c => tries(read, waits, () => real.first(c)),
        run: () => tries(read, waits, () => real.run())
    }
    return w
}

/** The D1 binding, with reads tried again when D1 drops for a moment (waits: the pauses between tries) */
export function withD1Retry<T extends D1Like>(db: T, waits: number[] = [150, 500]): T {
    return new Proxy(db, {
        get(target, key, receiver) {
            if (key === 'prepare') return (sql: string) => wrapStmt(target.prepare(sql), sql, waits)
            if (key === 'batch') {
                return (list: D1Stmt[]) => {
                    const reals = list.map(s => (s as never)[REAL] ?? s)
                    const read = list.every(s => isReadSql(String((s as never)[SQL] ?? '')))
                    return tries(read, waits, () => target.batch(reals))
                }
            }
            const v = Reflect.get(target, key, receiver)
            return typeof v === 'function' ? v.bind(target) : v
        }
    })
}
