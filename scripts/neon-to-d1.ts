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
import { neon } from '@neondatabase/serverless'
import { getTableName } from 'drizzle-orm'
import { checkCounts, countRows, loadSqlFile, orderedTables, quoteName, upserts, writeSqlFile } from './d1-rows.ts'

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined }
const from = arg('from')
const to = arg('to')
if (from !== 'dev' && from !== 'prod') throw new Error('Say where from: --from dev (Neon’s dev branch) or --from prod (live Neon)')
if (to !== 'local' && to !== 'remote') throw new Error('Say where to: --to local (.data/slate.db) or --to remote (live D1)')
if (from === 'dev' && to === 'remote') throw new Error('Live D1 only takes live data: use --from prod --to remote')
const neonUrl = from === 'prod' ? process.env.PROD_DATABASE_URL_UNPOOLED : process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
if (!neonUrl) throw new Error(`No Neon address for ${from} in .env`)
const pg = neon(neonUrl)

// ── Read Neon, write SQL ──
const statements: string[] = []
const counts: Record<string, number> = {}
for (const t of orderedTables()) {
    const name = getTableName(t)
    const order = name === 'pages' ? 'order by parent_id nulls first, created_at' : ''
    const rows = await pg.query(`select * from ${quoteName(name)} ${order}`) as Record<string, unknown>[]
    counts[name] = rows.length
    statements.push(...upserts(t, rows, 'postgres'))
}
const file = writeSqlFile(`neon-${from}`, statements)
console.log(`${statements.length} rows from Neon ${from} → ${file}`)
if (process.argv.includes('--sql-only')) process.exit(0)

await loadSqlFile(file, statements, to)
checkCounts('Neon', counts, await countRows(Object.keys(counts), to))
