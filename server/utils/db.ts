import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1'
// Nitro alias: server/db/local.ts in dev, server/db/none.ts in the Worker build (nuxt.config.ts). Typed below
// @ts-ignore the alias only exists inside Nitro's build
import { localDb } from '#slate-local-db'
import * as schema from '../../db/schema'

/** Drizzle over Slate's database: Cloudflare D1 (binding DB) live, a local SQLite file in dev. Both are async SQLite, with batch */
export type SlateDb = DrizzleD1Database<typeof schema>

let cached: SlateDb | undefined

export function useDb(): SlateDb {
    if (cached) return cached
    // Nitro puts the Worker's bindings here for every request and timed job
    const d1 = (globalThis as { __env__?: { DB?: Parameters<typeof withD1Retry>[0] } }).__env__?.DB
    if (d1) return (cached = drizzle(withD1Retry(d1) as never, { schema }))
    const local = localDb as null | ((s: typeof schema) => unknown)
    if (local) return (cached = local(schema) as SlateDb)
    throw createError({ statusCode: 503, statusMessage: 'Database not set up. Add the DB binding (D1) in wrangler.jsonc.' })
}

export { schema }
