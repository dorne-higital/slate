import { defineConfig } from 'drizzle-kit'

// Slate's database is Cloudflare D1. `yarn db:generate` writes new SQL into db/d1-migrations after a schema change;
// `yarn db:migrate` applies it to the local file (.data/slate.db) and `yarn db:migrate:prod` to live D1 with wrangler.
// The Postgres history (Neon, until Dec 2026) stays in db/migrations.
export default defineConfig({
    dialect: 'sqlite',
    schema: './db/schema.ts',
    out: './db/d1-migrations',
    dbCredentials: { url: `file:${process.env.SLATE_DB_FILE || '.data/slate.db'}` }
})
