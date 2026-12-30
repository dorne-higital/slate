# CLAUDE.md

Slate is a multi-tenant website builder/CMS: one deployment serves Slate's own marketing site, the CMS, and every client site. Rebuilt from scratch in Nov 2026 (old Supabase/Vercel version lives in git history on `main` before the `rebuild` branch).

## Stack

- **Nuxt 4** single app (`app/` = frontend, `server/` = Nitro API, `shared/` = code used by both, auto-imported)
- **Cloudflare Workers** hosting (`nitro.preset: 'cloudflare_module'`, `wrangler.jsonc`). Custom client domains via Cloudflare for SaaS.
- **Cloudflare D1** (SQLite, EU jurisdiction), binding `DB`, via Drizzle ORM (`server/utils/db.ts`, `db/schema.ts`). No interactive transactions — use `db.batch([...])`. D1 takes at most 100 values in one query and 100 KB per statement: split long `inArray` lists and multi-row inserts with `chunked` / `inChunks` / `rowsPerInsert` (`server/utils/rawSql.ts`); the local driver enforces the same limits. Times are stored as ms, booleans as 0/1, JSON and lists as text; hand-written SQL goes through `rawRows` / `rawNumber`, which turn named columns back into ISO times and booleans. Neon was the database until 31 Dec 2026 (kept two weeks after the move).
- **Better Auth** (email + password) in `server/utils/auth.ts`, endpoints at `/api/auth/*`.
- Designs: the "Slate — site and CMS redesign" canvas artifact (https://claude.ai/artifact/6iSQ4irmSJSQ9vXm2ap5fG). Brand tokens are in `app/assets/css/main.css`.

## Commands

```bash
yarn install
yarn dev            # local dev (reads .env at repo root)
yarn typecheck
yarn db:generate    # after editing db/schema.ts → new SQL in db/d1-migrations
yarn db:migrate     # apply migrations to the local database (.data/slate.db)
yarn db:migrate:prod  # apply them to live D1 — do this before deploying code that needs them
yarn db:pull        # make the local database a copy of live D1 (keeps the old file beside it)
yarn db:restore <backup.json.gz> --check | --to local | --to remote --db <empty D1>   # restore an Admin backup
yarn stripe:setup   # make Stripe products/prices/portal match shared/utils/plans.ts (safe to re-run)
yarn preview        # build + run in the real Workers runtime (wrangler dev)
yarn deploy         # build + deploy to Cloudflare
```

Tests:

```bash
yarn test           # unit tests (tests/unit): shared rules, no server or database
yarn dev:test       # dev server with Cloudflare's Turnstile test keys (needed by the API tests); billing tests also need NUXT_STRIPE_SECRET_KEY set to the sk_test_ key
yarn test:api       # end-to-end API tests (tests/api) against yarn dev:test and the local database file it uses (same SLATE_DB_FILE for both); cleans up after itself
# Marketing coming-soon tests also need a server with NUXT_PUBLIC_COMING_SOON=true (e.g. port 3003) and TEST_COMING_SOON_URL set; they skip otherwise
# Enquiry-mode tests need a server with NUXT_PUBLIC_MAINTENANCE=true and NUXT_MAINTENANCE_DOOR (port 3005, the test Turnstile keys), plus TEST_MAINTENANCE_URL and TEST_MAINTENANCE_DOOR, and TEST_BASE_URL pointing at a normal yarn dev:test server; they skip otherwise
```

## Enquiry front page (how slatecms.co.uk runs)

slatecms.co.uk is enquiry-led for the long term: never describe it as "closed". `NUXT_PUBLIC_MAINTENANCE` in `wrangler.jsonc` (an old name) turns it on; client sites are unaffected. Everyone gets the enquiry landing page (`ClosedForMaintenance.vue`, asking the guides site's "Project enquiry" form as a chat; create it with `scripts/seed-enquiry-form.mjs`). Answers become an **application** in Admin → Applications (`server/api/marketing/enquiry.post.ts` → `saveApplication`), the same as the Get started form. From there: create account and site, build it, send the login link (`/welcome`, open to signed-out people). Every other page redirects home, the API answers 503 for signed-out people and sign-up is off. Log in, password reset and login links stay open, and anyone signed in can use the CMS; platform admins see every other page too.

## Databases

Live data is D1 `slate` on Cloudflare (the Worker's `DB` binding in `wrangler.jsonc`). Locally, `yarn dev` and the tests use a SQLite file, `.data/slate.db` (or `SLATE_DB_FILE`), through libSQL (`server/db/local.ts`), because workerd needs macOS 13.5+. Make it with `yarn db:migrate` then `yarn db:pull` (a copy of live), so local testing never touches live data. Scripts use `scripts/db.mjs`: the local file by default, live D1 through wrangler with `--prod`. `db/migrations` is the old Postgres history; D1's are in `db/d1-migrations`.

## Access control

- A `site_members(site_id, user_id, role)` row is the only thing granting access to a site. Roles: `owner > admin > editor > viewer` (`ROLE_RANK` in `shared/types`).
- `user.is_platform_admin` sees everything. It is never settable from the app (`input: false` in Better Auth); promote with a manual SQL UPDATE.
- **Every API route touching a site calls `requireSiteAccess(event, siteId, minRole)` first.** It answers 404 for sites you can't see. There's no RLS in this version, so this check is the boundary — never query site data without it.
- `useMe()` / `middleware/auth.ts` are UX only.
- `server/middleware/same-origin.ts` rejects state-changing `/api/` requests from any origin but Slate's own (client subdomains are same-site with slatecms.co.uk). `/api/public/*` is exempt.
- Plan limits: `requireWithinPlan(site, included => ..., message)` (server/utils/billing.ts). There are no plan tiers: what a client's agreement includes (`Included`, `shared/utils/included.ts`) and their price are set per client in Admin › Clients; new clients and trials get the defaults set there. No prices on slatecms.co.uk.
- Customer accounts (a client site's own visitors signing in) are separate from Better Auth: `server/utils/customers.ts`, `slate_customer` cookie, only on when both `Included.customerAccounts` (Slate's switch) and `sites.customers.on` are. Their public routes are under `/api/public/account/*` and call `requireSameOriginHost` for anything that changes state.
- Platform plan and status of every feature: `docs/plan.md`.

## Tenant routing

`app/router.options.ts` picks the route set by hostname: Slate's own host (`NUXT_PUBLIC_APP_HOST`, or any `localhost`) gets everything except `pages/_site`; any other host gets only `pages/_site`, mounted at `/`. `server/utils/tenant.ts` maps a host to a site (`{slug}.{sitesDomain}` or `sites.custom_domain`). Locally, `{slug}.localhost:3001` shows a client site.

## Conventions

- 4-space indent, single quotes, no semicolons, no trailing commas.
- Components use bare names (`pathPrefix: false`).
- Pages store blocks as JSONB: `blocks` (draft) and `published_blocks` (live). Publishing copies one to the other.
- Block components live in `app/components/blocks/`, registered in `BlockView.vue`; fields in `shared/utils/blockTypes.ts`. Every block also gets the section options (`SECTION_FIELDS`: background, spacing, fade-in, anchor). New fields must keep old saved blocks working (use `choice()` for defaults).
- Projects are rows in `pages` with `kind = 'project'` at `/work/{slug}`, with details in `pages.project`. They're hidden from the Pages list and auto menus, and edited in the normal page editor.
- Copy follows the brand sheet: plain words, sentence case, no exclamation marks, errors say what to do next.
