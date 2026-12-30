// Local dev only (nuxt.config.ts points '#slate-local-db' here in dev, and at none.ts for the Worker, so libSQL never ships).
// The database is a plain SQLite file, .data/slate.db unless SLATE_DB_FILE says otherwise. It refuses what D1 refuses
// (server/utils/d1.ts), and switches on what D1 always has on: foreign keys. WAL lets the API tests use it alongside.
import { createClient, type Client, type InStatement } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { checkD1Limits } from '../utils/d1'

const argsOf = (s: InStatement) => typeof s === 'string' ? [] : Array.isArray(s.args) ? s.args : Object.values(s.args ?? {})
const sqlOf = (s: InStatement) => typeof s === 'string' ? s : s.sql

/** A libSQL client on the local file that checks D1's limits and has foreign keys on */
export function localClient(file = process.env.SLATE_DB_FILE || '.data/slate.db'): Client {
    const client = createClient({ url: `file:${file}` })
    const ready = client.executeMultiple('pragma journal_mode = wal; pragma busy_timeout = 5000; pragma foreign_keys = on;')
    return new Proxy(client, {
        get(target, key, receiver) {
            if (key === 'execute') {
                return async (stmt: InStatement, args?: unknown[]) => {
                    await ready
                    const s = args ? { sql: sqlOf(stmt), args } as InStatement : stmt
                    checkD1Limits(sqlOf(s), argsOf(s))
                    return target.execute(s)
                }
            }
            if (key === 'batch') {
                return async (stmts: InStatement[], mode?: Parameters<Client['batch']>[1]) => {
                    await ready
                    for (const s of stmts) checkD1Limits(sqlOf(s), argsOf(s))
                    return target.batch(stmts, mode)
                }
            }
            const v = Reflect.get(target, key, receiver)
            return typeof v === 'function' ? v.bind(target) : v
        }
    })
}

/** Drizzle over the local file */
export function localDb<S extends Record<string, unknown>>(schema: S) {
    return drizzle(localClient(), { schema })
}
