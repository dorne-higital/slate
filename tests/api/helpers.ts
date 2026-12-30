/**
 * Helpers for the API tests. They talk to a running dev server (TEST_BASE_URL, default http://localhost:3001)
 * started with Cloudflare's Turnstile test keys (yarn dev:test), and read/clean the same local database file the server
 * uses (SLATE_DB_FILE, default .data/slate.db). The live database is D1 on Cloudflare and can't be reached from here.
 * Every account they make is test+…@example.com and is deleted afterwards.
 */
import { config } from 'dotenv'
import { createHmac } from 'node:crypto'
import { request } from 'node:http'
import { createClient, type InValue } from '@libsql/client'
import { getTableColumns, is } from 'drizzle-orm'
import { SQLiteTable } from 'drizzle-orm/sqlite-core'
import * as schema from '../../db/schema'

config({ quiet: true })
export const BASE = process.env.TEST_BASE_URL ?? 'http://localhost:3001'
const db = createClient({ url: `file:${process.env.SLATE_DB_FILE || '.data/slate.db'}` })
await db.execute('pragma busy_timeout = 5000')

// What each column holds, from the schema, so answers come back as the Postgres driver gave them
// (parsed JSON, true/false, Dates). A name used for JSON in one table and text in another is parsed when it can be
const kinds = new Map<string, Set<string>>()
for (const t of Object.values(schema)) {
    if (!is(t, SQLiteTable)) continue
    for (const c of Object.values(getTableColumns(t))) {
        const k = c.columnType === 'SQLiteTextJson' ? 'json' : c.columnType === 'SQLiteBoolean' ? 'bool' : c.columnType === 'SQLiteTimestamp' ? 'time' : 'plain'
        kinds.set(c.name, (kinds.get(c.name) ?? new Set()).add(k))
    }
}
const decode = (name: string, v: unknown) => {
    const k = kinds.get(name)
    if (v === null || v === undefined || !k) return v
    if (k.size === 1 && k.has('bool')) return Boolean(Number(v))
    if (k.size === 1 && k.has('time')) return new Date(Number(v))
    if (k.has('json') && typeof v === 'string') {
        try { return JSON.parse(v) } catch { if (k.size === 1) throw new Error(`${name} isn't JSON: ${v.slice(0, 40)}`) }
    }
    return v
}
const encode = (v: unknown): InValue => {
    if (v instanceof Date) return v.getTime()
    if (typeof v === 'boolean') return v ? 1 : 0
    if (v !== null && typeof v === 'object') return JSON.stringify(v)
    return v as InValue
}
// Postgres-only syntax that SQLite would reject or read differently, caught with a clear message
const POSTGRES_ONLY = /::[a-z]|\bnow\(\)|\binterval\s+'|=\s*any\(|\bilike\b|\bjsonb\b/i

/** Runs SQL on the test database: sql`select … where id = ${id}`. Times go in as Dates or ms and come out as Dates */
export async function sql<T = Record<string, any>>(parts: TemplateStringsArray, ...values: unknown[]): Promise<T[]> {
    const text = parts.join('?')
    if (POSTGRES_ONLY.test(text)) throw new Error(`Postgres-only SQL in a test, rewrite it for SQLite: ${text.slice(0, 120)}`)
    const res = await db.execute({ sql: text, args: values.map(encode) })
    return res.rows.map(r => Object.fromEntries(res.columns.map((c, i) => [c, decode(c, r[i])])) as T)
}

/** Saves the page views waiting in storage now, rather than at the next 6-hourly run (server/tasks/stats/flush-views) */
export async function flushViews(base = BASE) {
    const res = await fetch(`${base}/_nitro/tasks/stats:flush-views`, { method: 'POST' })
    if (!res.ok) throw new Error(`Couldn't save the waiting page views (${res.status}). Is the dev server running?`)
}

/** A new id for a row a test inserts itself (the app makes them in code, so SQLite has no default) */
export const newId = () => crypto.randomUUID()

export const TURNSTILE_TEST_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX'

/** A private sign-up link key, made like server/utils/signupLink.ts (sign-up is closed to the public). */
export function signupKey() {
    const expiry = String(Math.floor(Date.now() / 1000) + 3600)
    const sig = createHmac('sha256', `signup-link:${process.env.NUXT_BETTER_AUTH_SECRET}`).update(expiry).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    return `${expiry}.${sig}`
}
const run = Date.now().toString(36)
let n = 0
export const testEmail = (label: string) => `test+${label}-${run}-${++n}@example.com`

/** A visitor with its own cookies. */
export class Client {
    cookies = new Map<string, string>()
    constructor(public hostHeader?: string, public base = BASE) {}
    /** Node's http module rather than fetch, because fetch won't send a custom Host header (needed to visit a client site). */
    req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ status: number, json: any, text: string, location?: string }> {
        const url = new URL(path, this.base)
        const data = body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body)
        return new Promise((resolve, reject) => {
            const r = request(url, {
                method,
                headers: {
                    'content-type': 'application/json',
                    'origin': this.base,
                    ...(this.hostHeader ? { host: this.hostHeader } : {}),
                    ...(this.cookies.size ? { cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ') } : {}),
                    ...(data ? { 'content-length': String(Buffer.byteLength(data)) } : {}),
                    ...headers
                }
            }, (res) => {
                for (const c of res.headers['set-cookie'] ?? []) {
                    const [pair] = c.split(';')
                    const i = pair!.indexOf('=')
                    this.cookies.set(pair!.slice(0, i), pair!.slice(i + 1))
                }
                const chunks: Buffer[] = []
                res.on('data', (c: Buffer) => chunks.push(c))
                res.on('end', () => {
                    const text = Buffer.concat(chunks).toString('utf8')
                    let json: any = null
                    try { json = JSON.parse(text) } catch { /* not JSON */ }
                    resolve({ status: res.statusCode ?? 0, json, text, location: res.headers.location })
                })
            })
            r.on('error', reject)
            if (data) r.write(data)
            r.end()
        })
    }

    get = (p: string) => this.req('GET', p)
    post = (p: string, b?: unknown) => this.req('POST', p, b ?? {})
    patch = (p: string, b: unknown) => this.req('PATCH', p, b)
    put = (p: string, b: unknown) => this.req('PUT', p, b)
    del = (p: string, b?: unknown) => this.req('DELETE', p, b)
    /** Sends one file as multipart form data (field "file") */
    upload = (p: string, filename: string, bytes: Buffer, type = 'application/octet-stream', headers: Record<string, string> = {}) => {
        const boundary = `----slate${Date.now()}`
        const body = Buffer.concat([
            Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${type}\r\n\r\n`),
            bytes,
            Buffer.from(`\r\n--${boundary}--\r\n`)
        ])
        return this.req('POST', p, body, { 'content-type': `multipart/form-data; boundary=${boundary}`, ...headers })
    }
}

const made: string[] = []

/** Signs up a new person with their own site. */
export async function newAccount(label: string, base = BASE) {
    const c = new Client(undefined, base)
    const email = testEmail(label)
    const r = await c.post('/api/signup', { name: `Test ${label}`, email, password: 'correct-horse-battery', siteName: `Test ${label} ${run}`, layout: 'blank', country: 'GB', turnstile: TURNSTILE_TEST_TOKEN, key: signupKey() })
    if (r.status !== 200) throw new Error(`Sign-up failed (${r.status}): ${r.text.slice(0, 200)}. Is the dev server running with yarn dev:test?`)
    made.push(email)
    const [{ id }] = await sql`select id from "user" where email = ${email}` as { id: string }[]
    return { client: c, email, userId: id, siteId: r.json.siteId as string }
}

export async function makeAdmin(userId: string) {
    await sql`update "user" set is_platform_admin = true where id = ${userId}`
}

/** Deletes every account (and its sites) made by this test run. */
export async function cleanUp() {
    for (const email of made.splice(0)) {
        const rows = await sql`select id from "user" where email = ${email}` as { id: string }[]
        for (const { id } of rows) {
            await sql`delete from sites where id in (select site_id from site_members where user_id = ${id})`
            await sql`delete from sites where billing_user_id = ${id}`
            await sql`delete from billing_accounts where user_id = ${id}`
            await sql`delete from "user" where id = ${id}`
        }
    }
}
