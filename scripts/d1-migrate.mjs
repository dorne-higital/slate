// yarn db:migrate: applies db/d1-migrations to the local database file (.data/slate.db, or SLATE_DB_FILE), in order,
// once each. It keeps track in d1_migrations, the same table wrangler uses on live D1, so a copy of live knows what it has.
import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { createClient } from '@libsql/client'

const file = process.env.SLATE_DB_FILE || '.data/slate.db'
mkdirSync(dirname(file), { recursive: true })
const db = createClient({ url: `file:${file}` })
await db.executeMultiple('pragma journal_mode = wal; pragma foreign_keys = on; create table if not exists d1_migrations (id integer primary key autoincrement, name text unique, applied_at timestamp default current_timestamp not null);')
const done = new Set((await db.execute('select name from d1_migrations')).rows.map(r => String(r.name)))
const todo = readdirSync('db/d1-migrations').filter(f => f.endsWith('.sql')).sort().filter(f => !done.has(f))
for (const name of todo) {
    const statements = readFileSync(`db/d1-migrations/${name}`, 'utf8').split('--> statement-breakpoint').map(s => s.trim()).filter(Boolean)
    await db.batch([...statements, { sql: 'insert into d1_migrations (name) values (?)', args: [name] }], 'write')
    console.log(`Applied ${name}`)
}
console.log(todo.length ? `${file} is up to date.` : `${file} was already up to date.`)
db.close()
