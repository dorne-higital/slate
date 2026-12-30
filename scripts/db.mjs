/**
 * Slate's database for scripts. Locally it's the file `yarn dev` uses (SLATE_DB_FILE, default .data/slate.db); with
 * --prod on the command line it's live D1 on Cloudflare, through wrangler (you need to be logged in: npx wrangler login).
 *
 *   import { sql, prod } from './db.mjs'
 *   const [site] = await sql`select id from sites where slug = ${slug}`
 *   await sql.transaction([sql`update …`, sql`insert …`])     all or nothing
 *
 * Values go in as SQLite keeps them: Dates as milliseconds, true/false as 1/0, objects and lists as JSON text.
 * Text that is JSON comes back parsed. Postgres casts (::jsonb) are dropped and now() becomes D1's time in ms,
 * so older scripts' SQL keeps working; every table's id is made in code, so inserts give one (newId()).
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { createClient } from '@libsql/client'

export const prod = process.argv.includes('--prod')
export const newId = () => randomUUID()
const D1_NAME = 'slate'
const NOW = '(cast(unixepoch(\'subsec\') * 1000 as integer))'

const toSqlite = text => text.replace(/::(jsonb|json|int|bigint|text|uuid|timestamptz)\b/g, '').replace(/\bnow\(\)/g, NOW)
const encode = (v) => {
    if (v === undefined) return null
    if (v instanceof Date) return v.getTime()
    if (typeof v === 'boolean') return v ? 1 : 0
    if (v !== null && typeof v === 'object') return JSON.stringify(v)
    return v
}
const decode = (v) => {
    if (typeof v !== 'string' || !/^[[{]/.test(v)) return v
    try { return JSON.parse(v) } catch { return v }
}
const literal = (v) => {
    if (v === null || v === undefined) return 'NULL'
    if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL'
    if (typeof v === 'bigint') return String(v)
    return `'${String(v).replace(/'/g, '\'\'')}'`
}
/** The statement with its values written in, for wrangler (which can't take them separately) */
const inline = q => q.text.split('?').map((part, i) => i === 0 ? part : literal(q.args[i - 1]) + part).join('')

let local
const localDb = () => {
    if (local) return local
    const file = process.env.SLATE_DB_FILE || '.data/slate.db'
    local = createClient({ url: `file:${file}` })
    return local
}
const rowsOf = res => res.rows.map(r => Object.fromEntries(res.columns.map((c, i) => [c, decode(r[i])])))

function wrangler(args) {
    return execFileSync('npx', ['wrangler', 'd1', 'execute', D1_NAME, '--remote', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}
async function run(q) {
    if (!prod) {
        const db = localDb()
        await db.execute('pragma foreign_keys = on')
        return rowsOf(await db.execute({ sql: q.text, args: q.args }))
    }
    const out = JSON.parse(wrangler(['--json', '--command', inline(q)]))
    return (out[0]?.results ?? []).map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, decode(v)])))
}

class Query {
    constructor(parts, values) {
        // A ? inside the SQL text itself would shift the values, so it isn't allowed
        if (parts.some(p => p.includes('?'))) throw new Error('Write values as ${…}, not ? in the SQL')
        this.text = toSqlite(parts.join('?'))
        this.args = values.map(encode)
    }

    then(ok, fail) { return run(this).then(ok, fail) }
}

/** sql`…` runs when awaited and gives the rows */
export function sql(parts, ...values) { return new Query(parts, values) }

/** Runs the statements all or nothing. Gives each one's rows */
sql.transaction = async (queries) => {
    if (!prod) {
        const db = localDb()
        await db.execute('pragma foreign_keys = on')
        return (await db.batch(queries.map(q => ({ sql: q.text, args: q.args })), 'write')).map(rowsOf)
    }
    // D1 runs a file in one transaction
    const dir = join(tmpdir(), 'slate-scripts')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, `tx-${Date.now()}.sql`)
    writeFileSync(file, queries.map(q => inline(q).trim().replace(/;?$/, ';')).join('\n') + '\n')
    wrangler(['--yes', '--file', file])
    return queries.map(() => [])
}

console.log(prod ? 'Using live D1 (slate on Cloudflare)' : `Using the local database (${process.env.SLATE_DB_FILE || '.data/slate.db'})`)
