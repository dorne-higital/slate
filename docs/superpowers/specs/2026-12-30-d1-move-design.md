# Moving the database from Neon to Cloudflare D1: design

Asked for by Dan on 30 Dec 2026 ("lets start the move to this D1, get everything sorted and moved over asap").

## Why

Neon's bill keeps creeping up (now capped at $8 a month) and Dan wants fewer services to manage. Cloudflare already
runs Slate's hosting, files, bot check and client domains. D1 comes with the Workers plan Slate already pays for, never
goes to sleep (so no more "server shutting down" errors), and sits inside Cloudflare next to the Worker.

## Goals

- Every table and row moves from Neon to one D1 database, `slate`, with nothing lost.
- Slate works exactly as it does now: same pages, same API answers, same column names (the never-rename rule holds).
- Local dev and every test run without touching live, as now.
- Admin shows D1's health and size instead of Neon's spend.
- Neon stays untouched for two weeks after the move as a way back, then Dan cancels it.

## Non-goals

- No new features, no redesign of tables, no change to what any page or API answers.
- Email stays on Resend (Cloudflare Email Service later, once it leaves beta). Stripe and name.com stay.

## Anti-goals (a failure even if it works)

- Losing or changing any row during the move.
- Something passing locally but breaking on D1 (D1 has limits plain SQLite doesn't).
- A long outage on slatecms.co.uk or any client site.

## Constraints found

- **This Mac runs macOS 12.7; Cloudflare's local Workers runtime needs 13.5+.** So D1 can't run locally (nor can
  `wrangler dev`). Local dev and tests use a plain SQLite file through libSQL instead: D1 is SQLite, so the SQL is the same.
- D1 limits SQLite doesn't have: **at most 100 bound values per query**, statements up to 100 KB, no
  `BEGIN`/`COMMIT` (Slate already uses `db.batch`, which D1 runs as one transaction). The local driver checks the
  100-value limit and throws, so a query that would fail on D1 fails in tests first.
- Data is small: about 1,000 rows across 35 tables, 13 MB.
- Postgres-only code: 87 hand-written queries in 22 files (mostly admin overview, site stats, marketing, visitors), 35
  `db.execute` calls, 5 `ilike`, and 188 queries in the API tests. Two text-array columns.

## Approaches

1. **D1, with libSQL locally (chosen).** One provider, no database bill, no sleep. Costs the rewrite above.
2. Keep Postgres, move Neon to its Free plan. Nothing to rewrite, but it keeps a separate service, and the database
   still sleeps (and goes down if it passes 100 hours in a month).
3. Durable Objects with SQLite. Also Cloudflare, but Slate would need its own sharding and routing. Too much for a site
   this size.

## The design

**Driver.** `useDb()` returns Drizzle over the `DB` D1 binding in the Worker (Nitro puts bindings on
`globalThis.__env__` for every request and timed job). In dev it returns Drizzle over libSQL with the file
`.data/slate.db`. Both are Drizzle's async SQLite, so every query is written once. The libSQL import only exists in dev, so
it never ships to the Worker. D1 reads that fail for a moment (`Network connection lost`, timeouts) are tried again,
as now; writes aren't.

**Schema** (`db/schema.ts` becomes `drizzle-orm/sqlite-core`, same table and column names):

| Postgres | D1 |
|---|---|
| `uuid` with `defaultRandom()` | `text`, filled with `crypto.randomUUID()` |
| `timestamp` (with time zone) | `integer` milliseconds (`mode: 'timestamp_ms'`), so code still gets `Date`s |
| `jsonb` | `text` holding JSON (`mode: 'json'`) |
| `boolean` | `integer` 0/1 (`mode: 'boolean'`) |
| `text[]` (2 columns) | `text` holding a JSON array, same default (empty) |
| indexes, uniques, foreign keys | the same, foreign keys kept with their `on delete` rules |

**Migrations.** A fresh set for D1 in `db/d1-migrations` from drizzle-kit (dialect sqlite). The old Postgres folder
stays for history. `yarn db:migrate` applies them to the local file; `yarn db:migrate:prod` runs
`wrangler d1 migrations apply slate --remote`.

**Queries.** Hand-written SQL rewritten for SQLite: `now()` becomes a millisecond value passed in, `interval` becomes
arithmetic, `to_char`/`date_trunc` become `strftime` (in UTC, as now), `::int` casts go, `generate_series` becomes a
recursive CTE or a JS loop, `is distinct from` becomes `is not`, `ilike` becomes `like` (SQLite's `like` already ignores
case for English letters), and JSON operators become `json_extract`/`->>`. `db.execute` becomes `db.all`/`db.run`.

**Local data.** `yarn db:pull` copies live into `.data/slate.db` (`wrangler d1 export --remote`, then load). Until the
move, the same loader reads Neon's dev branch. Each repo copy has its own file, so my test server never shares Dan's.

**Tests.** The API tests' `sql` helper opens the same local file (WAL mode, so the dev server and the tests can both
use it). Their 188 queries are rewritten like the app's.

**Scripts.** One helper, `scripts/db.mjs`, gives the scripts a `sql` tag for the local file or for live D1 (through
`wrangler d1 execute --remote`, with values escaped). The one-off scripts that built past client sites keep working
through it. `restore-backup.ts` restores into D1.

**Backups.** D1's own Time Travel restores to any minute in the last 30 days. The twice-weekly backup to R2 stays
(same file format, read from D1), so there's still a copy outside the database.

**Admin.** The Neon cost card becomes a D1 card: database size against D1's 10 GB, plus rows read and written this month
against what the plan includes (Cloudflare's analytics, using the existing analytics token). The health line's Database
check says whether D1 answered and how full it is. The Neon usage code and key go.

**The move (needs Dan's yes on the day).**
1. Create the `slate` D1 database (Western Europe), apply the migrations.
2. Copy Neon's live data into it (`scripts/neon-to-d1.mjs`: reads Neon read-only, converts each value, writes in batches
   under D1's limits) and check every table's row count matches.
3. Dan pushes; Workers Builds deploys the D1 version.
4. Copy anything Neon got between steps 2 and 3 (`--since`), insert-or-replace by id. Then a smoke check: home page,
   a client site, the CMS API, admin health.
5. **If anything is wrong:** revert the merge and push. Slate is back on Neon, which still has everything from before
   step 3, and the few rows made on D1 are copied back with the same script in reverse.
6. Two weeks later, Dan cancels Neon.

## Calls left to the builder (mine)

- libSQL locally (not better-sqlite3), because it's async like D1 and has `batch`.
- Timestamps as milliseconds, not text: smaller, sort correctly, and Drizzle turns them back into `Date`s.
- D1 created with `--jurisdiction eu`: Cloudflare keeps the data in the EU (a promise, where a location hint is only a preference), close to the UK. The privacy page says so.
- Read replication stays off; it isn't needed at this size.
