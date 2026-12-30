/**
 * Shared by the scripts that load whole tables into D1 (neon-to-d1.ts, restore-backup.ts): the tables in an order
 * foreign keys allow, each value turned into what the D1 schema (db/schema.ts) stores, rows written as upserts by
 * their key, and loading into the local file or live D1 with a row count per table afterwards.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createClient } from '@libsql/client'
import { getTableColumns, getTableName, is, Table } from 'drizzle-orm'
import { getTableConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core'
import * as schema from '../db/schema.ts'

export const D1_NAME = 'slate'
const MAX_STATEMENT = 100_000

/** Every table, parents before children */
export function orderedTables(): SQLiteTable[] {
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
    return ordered
}

type Kind = 'ms' | 'bool' | 'json' | 'plain'
const kindOf = (columnType: string): Kind => columnType === 'SQLiteTimestamp' ? 'ms' : columnType === 'SQLiteBoolean' ? 'bool' : columnType === 'SQLiteTextJson' ? 'json' : 'plain'

/** A value as Postgres gave it (Dates or ISO text, true/false, parsed JSON) turned into what D1 stores */
function fromPostgres(kind: Kind, v: unknown): unknown {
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
export const quoteName = (name: string) => `"${name.replace(/"/g, '""')}"`

/**
 * One upsert per row, by the table's key, so running again is safe and nothing is deleted.
 * `shape` says how the rows were read: 'postgres' (Neon, or a slate-backup-1 file) or 'd1' (a slate-backup-2 file)
 */
export function upserts(table: SQLiteTable, rows: Record<string, unknown>[], shape: 'postgres' | 'd1'): string[] {
    const name = getTableName(table)
    const cols = Object.values(getTableColumns(table))
    const key = getTableConfig(table).primaryKeys[0]?.columns.map(c => c.name) ?? cols.filter(c => c.primary).map(c => c.name)
    if (!key.length) throw new Error(`${name} has no primary key, so its rows can’t be matched up`)
    return rows.map((row) => {
        // Only the columns the row has: an older backup may not have newer columns, and those keep their defaults
        const here = cols.filter(c => c.name in row)
        const names = here.map(c => c.name)
        const updates = names.filter(n => !key.includes(n)).map(n => `${quoteName(n)} = excluded.${quoteName(n)}`)
        const values = here.map(c => literal(shape === 'postgres' ? fromPostgres(kindOf(c.columnType), row[c.name]) : row[c.name]))
        const s = `insert into ${quoteName(name)} (${names.map(quoteName).join(', ')}) values (${values.join(', ')}) on conflict (${key.map(quoteName).join(', ')}) do ${updates.length ? `update set ${updates.join(', ')}` : 'nothing'};`
        if (s.length > MAX_STATEMENT) throw new Error(`A row in ${name} is over D1’s 100 KB statement limit (${s.length} bytes). Copy that table another way.`)
        return s
    })
}

/** Writes the statements to a SQL file in the OS temp folder and returns its path */
export function writeSqlFile(label: string, statements: string[]) {
    const dir = join(tmpdir(), 'slate-d1-load')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, `${label}-${Date.now()}.sql`)
    writeFileSync(file, ['PRAGMA defer_foreign_keys = true;', ...statements].join('\n') + '\n')
    return file
}

/** Row counts per table, in the local file (SLATE_DB_FILE, default .data/slate.db) or a D1 database on Cloudflare */
export async function countRows(names: string[], to: 'local' | 'remote', d1Name = D1_NAME): Promise<Record<string, number>> {
    // One row of counts (D1 refuses a long union all)
    const sel = `select ${names.map(n => `(select count(*) from ${quoteName(n)}) as ${quoteName(n)}`).join(', ')}`
    let row: Record<string, unknown>
    if (to === 'local') {
        const c = createClient({ url: `file:${process.env.SLATE_DB_FILE || '.data/slate.db'}` })
        row = (await c.execute(sel)).rows[0] as Record<string, unknown>
        c.close()
    } else {
        const out = execFileSync('npx', ['wrangler', 'd1', 'execute', d1Name, '--remote', '--json', '--command', sel], { encoding: 'utf8' })
        row = JSON.parse(out)[0].results[0]
    }
    return Object.fromEntries(names.map(n => [n, Number(row[n])]))
}

/** Runs the SQL file in one go: locally inside a transaction, on Cloudflare with wrangler (asks nothing: --yes) */
export async function loadSqlFile(file: string, statements: string[], to: 'local' | 'remote', d1Name = D1_NAME) {
    if (to === 'local') {
        const dbFile = process.env.SLATE_DB_FILE || '.data/slate.db'
        const c = createClient({ url: `file:${dbFile}` })
        const has = await c.execute('select count(*) n from sqlite_master where type = \'table\' and name = \'sites\'')
        if (!Number(has.rows[0]!.n)) throw new Error(`${dbFile} has no tables yet. Run yarn db:migrate first.`)
        await c.executeMultiple(`pragma foreign_keys = on; begin; ${['PRAGMA defer_foreign_keys = true;', ...statements].join('\n')} commit;`)
        c.close()
        return
    }
    execFileSync('npx', ['wrangler', 'd1', 'execute', d1Name, '--remote', '--yes', '--file', file], { stdio: 'inherit' })
}

/** Prints each table's rows on both sides and throws when the target has fewer */
export function checkCounts(fromLabel: string, counts: Record<string, number>, after: Record<string, number>) {
    let wrong = 0
    for (const [name, n] of Object.entries(counts)) {
        const m = after[name] ?? 0
        if (m < n) wrong++
        console.log(`${m < n ? '✗' : '✓'} ${name.padEnd(24)} ${fromLabel} ${String(n).padStart(5)}   D1 ${String(m).padStart(5)}`)
    }
    if (wrong) throw new Error(`${wrong} tables have fewer rows in D1 than in ${fromLabel}. Don’t switch over; look at the lines marked ✗.`)
    console.log('Every table has all its rows.')
}
