// Makes the local database (SLATE_DB_FILE, default .data/slate.db) a copy of live D1, for testing with real data.
// Live D1 is only read. The local file you had is kept beside it as slate-before-pull-<time>.db.
//   yarn db:pull
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { createClient } from '@libsql/client'

const file = process.env.SLATE_DB_FILE || '.data/slate.db'
const dir = join(tmpdir(), 'slate-d1-pull')
mkdirSync(dir, { recursive: true })
const dump = join(dir, `slate-${Date.now()}.sql`)
execFileSync('npx', ['wrangler', 'd1', 'export', 'slate', '--remote', '--output', dump], { stdio: 'inherit' })

if (existsSync(file)) {
    const kept = join(dirname(file), `slate-before-pull-${new Date().toISOString().replace(/[:.]/g, '-')}.db`)
    for (const end of ['-wal', '-shm']) if (existsSync(file + end)) renameSync(file + end, kept + end)
    renameSync(file, kept)
    console.log(`Kept your old local database as ${kept}`)
}
mkdirSync(dirname(file), { recursive: true })
const db = createClient({ url: `file:${file}` })
await db.executeMultiple(`pragma journal_mode = wal; pragma foreign_keys = off; ${readFileSync(dump, 'utf8')} pragma foreign_keys = on;`)
const { rows } = await db.execute('select count(*) n from sites')
console.log(`${file} is now a copy of live D1 (${rows[0].n} sites). Restart yarn dev to use it.`)
