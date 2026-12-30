/**
 * Restores a Slate backup (from Admin → Backups) into an EMPTY D1 database that already has Slate's tables.
 *
 *   yarn db:restore slate-2026-12-31-02-00.json.gz --check                     only read the file and say what's in it
 *   yarn db:restore slate-2026-12-31-02-00.json.gz --to local                  into SLATE_DB_FILE (default .data/slate.db)
 *   yarn db:restore slate-2026-12-31-02-00.json.gz --to remote --db slate-restore
 *
 * For a live restore, make a new D1 database first and give it Slate's tables:
 *   npx wrangler d1 create slate-restore --jurisdiction eu
 *   npx wrangler d1 migrations apply slate-restore --remote        (with that database added to wrangler.jsonc)
 * then point the DB binding in wrangler.jsonc at it and deploy. It never touches a database with data in it.
 *
 * Reads both kinds of backup: slate-backup-2 (D1, values as stored) and slate-backup-1 (from Neon, converted here).
 */
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { getTableName } from 'drizzle-orm'
import { checkCounts, countRows, loadSqlFile, orderedTables, upserts, writeSqlFile } from './d1-rows.ts'

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined }
const file = process.argv.find(a => a.endsWith('.json.gz'))
if (!file) throw new Error('Give the backup file, e.g. slate-2026-12-31-02-00.json.gz')
const backup = JSON.parse(gunzipSync(readFileSync(file)).toString('utf8')) as { format: string, createdAt: string, tables: { name: string, rows: Record<string, unknown>[] }[] }
const shape = backup.format === 'slate-backup-2' ? 'd1' : backup.format === 'slate-backup-1' ? 'postgres' : null
if (!shape) throw new Error('That isn’t a Slate backup file')
console.log(`Backup from ${backup.createdAt} (${shape === 'd1' ? 'D1' : 'Neon'})`)
for (const t of backup.tables) console.log(`  ${t.name.padEnd(24)} ${t.rows.length}`)
if (process.argv.includes('--check')) process.exit(0)

const to = arg('to')
if (to !== 'local' && to !== 'remote') throw new Error('Say where to: --to local, or --to remote --db <an empty D1 database>')
const dbName = arg('db')
if (to === 'remote' && !dbName) throw new Error('Name the empty D1 database to restore into: --db slate-restore')

const rowsOf = new Map(backup.tables.map(t => [t.name, t.rows]))
const tables = orderedTables().filter(t => rowsOf.has(getTableName(t)))
const names = tables.map(t => getTableName(t))
const before = await countRows(names, to, dbName)
const full = Object.entries(before).filter(([, n]) => n > 0)
if (full.length) throw new Error(`${full.map(([t, n]) => `${t} has ${n} rows`).join(', ')}. Restore only into an empty database.`)

const statements = tables.flatMap(t => upserts(t, rowsOf.get(getTableName(t))!, shape))
const sqlFile = writeSqlFile('restore', statements)
console.log(`${statements.length} rows → ${sqlFile}`)
await loadSqlFile(sqlFile, statements, to, dbName)
checkCounts('the backup', Object.fromEntries(tables.map(t => [getTableName(t), rowsOf.get(getTableName(t))!.length])), await countRows(names, to, dbName))
