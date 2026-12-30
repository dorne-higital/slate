/**
 * Copies Slate's data from Neon (Postgres) into D1 (SQLite), converting each value for the D1 schema (db/schema.ts):
 * times to milliseconds, true/false to 1/0, JSON and lists to JSON text. Neon is only read.
 *
 *   yarn db:copy-neon --from dev --to local      Neon's dev branch → .data/slate.db (or SLATE_DB_FILE)
 *   yarn db:copy-neon --from prod --to remote    live Neon → live D1 (the move; ask Dan first)
 *   add --sql-only to write the SQL file and stop
 *
 * Every row is added or updated by its key, so running it again is safe and picks up anything new; nothing is ever
 * deleted. It ends by comparing each table's row count on both sides.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { neon } from '@neondatabase/serverless'
import { createClient } from '@libsql/client'
import { getTableColumns, getTableName, is, Table } from 'drizzle-orm'
import { getTableConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core'
import * as schema from '../db/schema.ts'

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined }
const from = arg('from')
const to = arg('to')
if (from !== 'dev' && from !== 'prod') throw new Error('Say where from: --from dev (Neon’s dev branch) or --from prod (live Neon)')
if (to !== 'local' && to !== 'remote') throw new Error('Say where to: --to local (.data/slate.db) or --to remote (live D1)')
if (from === 'dev' && to === 'remote') throw new Error('Live D1 only takes live data: use --from prod --to remote')
const neonUrl = from === 'prod' ? process.env.PROD_DATABASE_URL_UNPOOLED : process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
if (!neonUrl) throw new Error(`No Neon address for ${from} in .env`)
const pg = neon(neonUrl)
const D1_NAME = 'slate'
const MAX_STATEMENT = 100_000

// ── The tables, parents before children ──
const tables = Object.values(schema).filter((v): v is SQLiteTable => is(v, Table)) as SQLiteTable[]
const parentsOf = (t: SQLiteTable) => getTableConfig(t).foreignKeys.map(fk => getTableName(fk.reference().foreignTable)).filter(n => n !== getTableName(t))
const ordered: SQLiteTable[] = []
const placed = new Set<string>()
while (ordered.length < tables.length) {
    const next = tables.find(t => !placed.has(getTableName(t)) && parentsOf(t).every(p => placed.has(p)))
    if (!next) throw new Error('The tables’ foreign keys go round in a circle; this script can’t order them')
    ordered.push(next)
    placed.add(getTableName(next))
}

// ── Values ──
type Kind = 'ms' | 'bool' | 'json' | 'plain'
const kindOf = (columnType: string): Kind => columnType === 'SQLiteTimestamp' ? 'ms' : columnType === 'SQLiteBoolean' ? 'bool' : columnType === 'SQLiteTextJson' ? 'json' : 'plain'
function convert(kind: Kind, v: unknown): unknown {
    if (v === null || v === undefined) return null
    if (kind === 'ms') {
        const ms = v instanceof Date ? v.getTime() : Date.parse(String(v))
        if (!Number.isFinite(ms)) throw new Error(`Not a time: ${String(v)}`)
        return ms
    }
    if (kind === 'bool') return v === true || v === 't' || v === 'true' ? 1 : 0
    if (kind === 'json') return JSON.stringify(v)
    if (typeof v === 'bigint') return Number(v)
    return v
}
function literal(v: unknown): string {
    if (v === null || v === undefined) return 'NULL'
    if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL'
    if (typeof v === 'boolean') return v ? '1' : '0'
    return `'${String(v).replace(/'/g, '\'\'')}'`
}
const q = (name: string) => `"${name.replace(/"/g, '""')}"`

// ── Read Neon, write SQL ──
const statements: string[] = []
const counts: Record<string, number> = {}
for (const t of ordered) {
    const name = getTableName(t)
    const cols = Object.values(getTableColumns(t))
    const config = getTableConfig(t)
    const key = config.primaryKeys[0]?.columns.map(c => c.name) ?? cols.filter(c => c.primary).map(c => c.name)
    if (!key.length) throw new Error(`${name} has no primary key, so its rows can’t be matched up`)
    const order = name === 'pages' ? 'order by parent_id nulls first, created_at' : ''
    const rows = await pg.query(`select * from ${q(name)} ${order}`) as Record<string, unknown>[]
    counts[name] = rows.length
    for (const row of rows) {
        const names = cols.map(c => c.name)
        const values = cols.map(c => literal(convert(kindOf(c.columnType), row[c.name])))
        const updates = names.filter(n => !key.includes(n)).map(n => `${q(n)} = excluded.${q(n)}`)
        const s = `insert into ${q(name)} (${names.map(q).join(', ')}) values (${values.join(', ')}) on conflict (${key.map(q).join(', ')}) do ${updates.length ? `update set ${updates.join(', ')}` : 'nothing'};`
        if (s.length > MAX_STATEMENT) throw new Error(`A row in ${name} is over D1’s 100 KB statement limit (${s.length} bytes). Copy that table another way.`)
        statements.push(s)
    }
}
const dir = join(tmpdir(), 'slate-neon-to-d1')
mkdirSync(dir, { recursive: true })
const file = join(dir, `${from}-${Date.now()}.sql`)
writeFileSync(file, ['PRAGMA defer_foreign_keys = true;', ...statements].join('\n') + '\n')
console.log(`${statements.length} rows from Neon ${from} → ${file}`)
if (process.argv.includes('--sql-only')) process.exit(0)

// ── Load it ──
let after: Record<string, number> = {}
if (to === 'local') {
    const dbFile = process.env.SLATE_DB_FILE || '.data/slate.db'
    const c = createClient({ url: `file:${dbFile}` })
    const has = await c.execute('select count(*) n from sqlite_master where type = \'table\' and name = \'sites\'')
    if (!Number(has.rows[0]!.n)) throw new Error(`${dbFile} has no tables yet. Run yarn db:migrate first.`)
    await c.executeMultiple(`pragma foreign_keys = on; begin; ${['PRAGMA defer_foreign_keys = true;', ...statements].join('\n')} commit;`)
    for (const name of Object.keys(counts)) after[name] = Number((await c.execute(`select count(*) n from ${q(name)}`)).rows[0]!.n)
    c.close()
} else {
    execFileSync('npx', ['wrangler', 'd1', 'execute', D1_NAME, '--remote', '--yes', '--file', file], { stdio: 'inherit' })
    const sel = Object.keys(counts).map(n => `select '${n}' t, count(*) n from ${q(n)}`).join(' union all ')
    const out = execFileSync('npx', ['wrangler', 'd1', 'execute', D1_NAME, '--remote', '--json', '--command', sel], { encoding: 'utf8' })
    after = Object.fromEntries((JSON.parse(out)[0].results as { t: string, n: number }[]).map(r => [r.t, r.n]))
}

// ── Check ──
let wrong = 0
for (const [name, n] of Object.entries(counts)) {
    const m = after[name] ?? 0
    if (m < n) wrong++
    console.log(`${m < n ? '✗' : '✓'} ${name.padEnd(24)} Neon ${String(n).padStart(5)}   D1 ${String(m).padStart(5)}`)
}
if (wrong) throw new Error(`${wrong} tables have fewer rows in D1 than in Neon. Don’t switch over; look at the lines marked ✗.`)
console.log('Every table has all its rows.')
