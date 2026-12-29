# Client agreements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Starter/Business/Studio tiers with one agreement per client (price, how they pay, and what's included), managed from a new Admin › Clients, with no prices on slatecms.co.uk.

**Architecture:** What's included is a jsonb `Included` on `billing_accounts`, with defaults in `platform_settings`. `siteBilling` keeps its status logic but takes limits from the payer's `included`. Every limit check reads it through the existing `requireWithinPlan`. Admin › Clients replaces Admin › Billing and reuses its agreement, invoice and attention routes. A one-off script copies each client's current tier limits into `included` before the code that reads it goes live.

**Tech Stack:** Nuxt 4, Nitro on Cloudflare Workers, Drizzle on Neon (HTTP driver, `db.batch`), Stripe REST via `server/utils/stripe`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-29-client-agreements-design.md`

## Global Constraints

- 4-space indent, single quotes, no semicolons, no trailing commas. Exported array literals go last in a file, with a doc comment above each.
- Never rename or remove DB columns. `plan`, `custom_plan`, `custom_interval`, `extra_page_packs` and the rest stay.
- Copy: sentence case, plain words, no exclamation marks, and errors say what to do next. No tier names (Starter, Business, Studio) and no list prices in anything a client or visitor sees.
- Dev Neon branch only. `yarn db:migrate:prod` and the live backfill only with Dan's OK. The migration and backfill must be live before the code that reads `included` is pushed.
- Every site route keeps `requireSiteAccess` first; every admin route keeps its platform-admin check.
- Test server: the rsync copy on port 3006 (never 3000 or 3001). Stop it when done.
- Typecheck and screenshots once at the end, not per task.

## Review Focus

1. A client with page packs or extra Studio sites today must keep the same page and site numbers after the backfill. The backfill test checks this, and so does its dry-run report.
2. Lowering an allowance below current use must only block adding (403 with a "what to do next" message), never hide or delete pages, forms, people or files. There's an API test that lowers pages below use and then edits an existing page.
3. A platform admin who is also the payer of some site (Slate's own) must still see the comped view there, not "viewing as".
4. A client whose `included` is null (a new account, or a missed backfill) must get the defaults, not COMPED and not a crash. Unit test.
5. Saving the agreement with `when: 'next'` on a subscription that still has page-pack or extra-site items must leave a single agreed price item. Unit test on the item list built for Stripe.

---

### Task 1: The `Included` type and its rules

**Files:**
- Create: `shared/utils/included.ts`
- Test: `tests/unit/included.test.ts`

**Interfaces:**
- Produces:
  - `interface Included { sites: number, pagesPerSite: number, formsPerSite: number, peoplePerSite: number, storageGB: number, blog: boolean, foodMenus: boolean, integrations: 'all' | 'basic' }`
  - `DEFAULT_INCLUDED: Included`: 1 site, 20 pages, 20 forms, 5 people, 25 GB, blog, food menus, all integrations
  - `COMPED_INCLUDED: Included`: today's COMPED numbers
  - `BASIC_INTEGRATIONS: (keyof SiteIntegrations)[]`: today's Starter list
  - `cleanIncluded(body: unknown, fallback = DEFAULT_INCLUDED): Included`: whole numbers clamped (sites 1–100, pages 1–1000, forms 1–100, people 1–100, storage 1–500 GB); booleans; anything unknown falls back
  - `includedFromTier(plan: string | null, packs: number, extraSites: number): Included`: the backfill mapping (Starter 1/5/1/1/5GB basic; Business 1/20+10×packs/20/5/25GB; Studio 5+extraSites/100/20/10/50GB; null means DEFAULT_INCLUDED)
  - `integrationAllowed(i: Included, key)`, `connectionsAllowed(i: Included)`, `storageBytes(i: Included)`
  - `includedRows(i: Included, used?: Partial<Record<'pages' | 'forms' | 'people' | 'storageBytes', number>>): string[]`: the client's "What's included" lines ("30 pages (14 used)", "Blog", "All integrations")
  - `INCLUDED_FIELDS`: last in the file, `{ key, label, kind: 'number' | 'switch' | 'integrations' }[]` for the admin form

- [ ] **Step 1: Write the failing tests** in `tests/unit/included.test.ts`:
  - `cleanIncluded({ pagesPerSite: '30', blog: false, storageGB: 9999 })` → pages 30, blog false, storage 500, everything else from `DEFAULT_INCLUDED`
  - `cleanIncluded(null)` equals `DEFAULT_INCLUDED`
  - `includedFromTier('business', 2, 0).pagesPerSite === 40`; `includedFromTier('studio', 0, 3).sites === 8`; `includedFromTier('starter', 5, 0).pagesPerSite === 5` (Starter never had packs); `includedFromTier(null, 0, 0)` equals `DEFAULT_INCLUDED`
  - `integrationAllowed({ ...DEFAULT_INCLUDED, integrations: 'basic' }, 'calendly') === false` and `'ga4'` → true
  - `includedRows({ ...DEFAULT_INCLUDED, pagesPerSite: 30 }, { pages: 14 })[0] === '30 pages (14 used)'`
- [ ] **Step 2: Run** `yarn test tests/unit/included.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `shared/utils/included.ts` with the signatures above.
- [ ] **Step 4: Run** `yarn test tests/unit/included.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `git add shared/utils/included.ts tests/unit/included.test.ts && git commit -m "Included: what a client's agreement gives them"`

### Task 2: Columns, defaults and limits from `included`

**Files:**
- Modify: `db/schema.ts` (`billingAccounts.included: jsonb('included').$type<Included>()`, `adminNotes: text('admin_notes')`), new migration via `yarn db:generate`
- Modify: `server/utils/billing.ts`, `shared/utils/plans.ts`, `shared/types/index.ts` (`BillingSummary`)
- Create: `server/utils/includedDefaults.ts`
- Test: `tests/unit/plans.test.ts` (rewrite), `tests/api/clientBilling.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `getDefaultIncluded(): Promise<Included>` (from `platform_settings` key `defaultIncluded`, cleaned, cached for 60 s in memory) and `setDefaultIncluded(i: Included)`
  - `limitsFor(status: BillingStatus, included: Included | null, defaults: Included): Included`: comped → `COMPED_INCLUDED`, trial → `defaults`, otherwise `included ?? defaults`
  - `BillingSummary.limits: Included` (was `PlanLimits`); `BillingSummary.included: Included | null`; `plan` and `specialPrice` stay in the type but are no longer shown
  - `requireWithinPlan(site, check: (i: Included) => boolean, message)`, same name and behaviour

- [ ] **Step 1: Write the failing tests**. Unit (`plans.test.ts`, rewritten): `limitsFor('trial', {...pages 99}, DEFAULT_INCLUDED)` gives the defaults, `limitsFor('active', null, DEFAULT_INCLUDED)` gives the defaults, `limitsFor('active', custom, d)` gives custom, `limitsFor('comped', …)` gives COMPED. API (`clientBilling.test.ts`): set `included.formsPerSite = 1` with SQL on an active account, then creating a second form → 403 whose message ends with "Ask us for more in Support". Set `pagesPerSite` below current use, then saving an existing page still → 200.
- [ ] **Step 2: Run** `yarn test tests/unit/plans.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Add the columns and run `yarn db:generate` and `yarn db:migrate` (dev only).
  - Make `summary()` load defaults once per request.
  - Point every check at `Included`: `limits.storageBytes` becomes `storageBytes(limits)`, and integrations go through `integrationAllowed`. Callers: forms, posts, food-menus, integrations.put, connections get/put, invites, media, `sites/index.post.ts`, `server/utils/events.ts`, `notify.ts`.
  - Limit messages read "Your plan includes N … Ask us for more in Support."
  - Remove `syncPagePacks`, `syncExtraSites`, `server/api/sites/[siteId]/page-packs.post.ts`, `PAGE_PACK*`, `EXTRA_SITE_*`, `extraSitePrice`. `sitePages` and `pageLimit` become `included.pagesPerSite`.
  - Delete `PLANS`, `findPlan`, `TRIAL_PLAN`, `priceLookupKey` and `BESPOKE` once nothing imports them (Task 5 removes the last callers; until then keep `findPlan` for the backfill only).
- [ ] **Step 4: Run** `yarn test` and the API test on the 3006 server. Expected: PASS.
- [ ] **Step 5: Commit** "Limits come from each client's agreement, with defaults for trials".

### Task 3: Backfill existing clients

**Files:**
- Create: `scripts/backfill-included.ts`
- Test: `tests/unit/included.test.ts` (mapping already covered), with a dry run on dev as the check

**Interfaces:**
- Consumes: `includedFromTier` (Task 1), the columns (Task 2).
- Produces: `yarn tsx scripts/backfill-included.ts [--apply] [--prod]`. It reads each `billing_accounts` row with `included IS NULL`. Its tier is `custom_plan ?? plan` (trial accounts get null, which means the defaults). Page packs are the sum of `sites.extra_page_packs` for the payer's sites; extra sites are the extra-site item quantity on their Stripe subscription (read only, when there's a subscription). It prints one line per account (email, tier, packs, extra sites, the resulting `Included`) and a list of subscriptions that still have page-pack or extra-site items. It writes only with `--apply`, in one `db.batch`.

- [ ] **Step 1:** Write the script, dry run by default.
- [ ] **Step 2: Run** it on dev without `--apply`. Expected: one line per account, and every Business account with packs shows `pagesPerSite = 20 + 10 × packs`.
- [ ] **Step 3: Run** with `--apply` on dev, then the dry run again. Expected: "0 accounts to fill".
- [ ] **Step 4: Commit** "Script to copy each client's current plan into their agreement".

### Task 4: Stripe on one product, plain wording

**Files:**
- Modify: `server/api/admin/billing/sites/[siteId]/plan.put.ts`, `shared/utils/billingPlan.ts`, `scripts/stripe-setup.ts`, `server/api/sites/[siteId]/billing/index.get.ts` (`invoiceLine`), `server/utils/notify.ts` (plan emails), `server/utils/billing.ts` (`syncSubscription`)
- Test: `tests/unit/billingPlan.test.ts`, `tests/api/adminBilling.test.ts`

**Interfaces:**
- Produces:
  - `PlanInput` without `plan`; `cleanPlanInput` no longer asks for features ("Pick how often they pay" when the interval is missing)
  - `AgreedPlan.plan` dropped from what's sent to the client
  - `subscriptionItems(currentItems: { id: string, price: string }[], newPriceId: string)`: Stripe item updates that delete every item but one and set that one to the agreed price
  - `websiteProduct(): Promise<string>`: finds or makes the `slate_website` product, "Slate website"
  - `invoiceLine` returns "Website, monthly" or "Website, yearly" for any Slate subscription price

- [ ] **Step 1: Write the failing tests.**
  - Unit: `subscriptionItems([{id:'a',price:'p1'},{id:'b',price:'pack'}], 'new')` equals `[{ id: 'a', price: 'new' }, { id: 'b', deleted: true }]`. `cleanPlanInput` passes without a `plan`.
  - API (`adminBilling.test.ts`, which already runs against Stripe test mode): saving an agreement creates a price on `slate_website`. The plan email text has no "Business", "Starter" or "Studio".
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Agreed prices are made on `websiteProduct()`, with metadata `slate_agreement: '1'`.
  - `syncSubscription` no longer derives a tier from the price.
  - `stripe:setup` only makes the `slate_website` product and keeps the portal settings. It deactivates nothing on its own; old tier prices stay for running subscriptions.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** "Agreed prices on one Slate website product; no tier names in invoices or emails".

### Task 5: Admin › Clients

**Files:**
- Create:
  - `server/api/admin/clients/index.get.ts`
  - `server/api/admin/clients/[siteId]/index.get.ts`
  - `server/api/admin/clients/[siteId]/included.put.ts`
  - `server/api/admin/clients/[siteId]/notes.put.ts`
  - `server/api/admin/clients/defaults.get.ts` and `defaults.put.ts`
  - `app/pages/admin/clients/index.vue` and `app/pages/admin/clients/[siteId].vue`
- Modify:
  - `app/components/AdminHeader.vue` (Billing becomes Clients)
  - `app/pages/admin/billing.vue` (becomes a redirect to `/admin/clients`)
  - `app/pages/admin/index.vue` (the Plan column shows the agreed price)
  - `app/pages/admin/applications.vue` (drop the `PLAN` labels; show "Price to agree")
- Test: `tests/api/adminClients.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 2 and 4. Existing routes are reused unchanged: `plan.put`, `end.post`, `keep.post`, `attention.get`, `invoices/*`.
- Produces:
  - `GET /api/admin/clients` → `{ totals: { paying, monthlyPence, trial, free, needsYou }, rows: ClientRow[] }`, where `ClientRow = { siteId, name, address, client: { name, email } | null, agreed: AgreedPlan | null, status: 'paying' | 'trial' | 'waiting' | 'cancelling' | 'paused' | 'free' | 'slate', pages: { used, limit }, storageBytes, included: Included }`. It runs a fixed number of queries whatever the number of sites (grouped counts, no per-row query). Yearly prices count as amount ÷ 12 in `monthlyPence`.
  - `GET /api/admin/clients/:siteId` → the row plus `{ payerId, notes, usage: { pages, forms, people, storageBytes, sites }, cancellations, otherSites: { id, name }[] }`
  - `PUT .../included` with `{ included, copyFrom?: siteId }` → `{ included }`, cleaned by `cleanIncluded`. It never touches Stripe. 404 for a site with no payer.
  - `PUT .../notes` with `{ notes }` (2,000 characters at most)
  - `GET`/`PUT /api/admin/clients/defaults`

- [ ] **Step 1: Write the failing API tests:**
  - A non-admin gets 404 on every route.
  - The list includes a new client site with status `trial` and the default pages limit.
  - PUT included `{ pagesPerSite: 30 }`, then the client's `GET /api/sites/:id/billing` shows `limits.pagesPerSite === 30`.
  - `copyFrom` copies another client's `included`.
  - Notes save and come back.
  - Changing the defaults changes a trial client's limits.
- [ ] **Step 2: Run** `TEST_BASE_URL=http://localhost:3006 yarn test:api tests/api/adminClients.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the routes. Build the pages from the canvas mockups ("Admin · Clients", "Admin · One client"):
  - The list: totals, Needs you, search, filters with counts, and the table.
  - The client page: the agreement form moved over from `admin/billing.vue`, one-off invoice, end or keep, notes, and What's included (number inputs with use beside them, feature switches, Copy from another client, Save what's included).
  - A Defaults panel on the list page.
- [ ] **Step 4: Run** the tests. Expected: PASS. Check both pages in the browser on 3006.
- [ ] **Step 5: Commit** "Admin › Clients: every site, its agreement, what's included and its use".

### Task 6: The client's Billing page, and seeing it as them

**Files:**
- Modify: `server/utils/billing.ts` (`siteBilling(site, viewerId, { asPayer })`), `server/api/sites/[siteId]/billing/index.get.ts`, `app/pages/sites/[siteId]/billing.vue`
- Test: `tests/api/clientBilling.test.ts`

**Interfaces:**
- Produces: `GET /api/sites/:id/billing` for a platform admin who isn't the payer returns the payer's view, with the payer's Stripe card, details, invoices and next payment, plus `viewingAs: { name: string }`. For anyone else it's unchanged. A comped site still shows "No plan needed".

- [ ] **Step 1: Write the failing tests.**
  - An admin (made with SQL on a test user) reads a client's billing → `viewingAs.name` is the client's name, `youPay` is true and `limits` are the client's.
  - The same admin POSTing checkout → 403 (it already needs the payer).
  - The client's own read has no `viewingAs`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The page shows the price and how they pay, then "What's included" from `includedRows`, then "Need more? Ask us" (linking to Support), card, invoices and cancel as today.
  - Remove the page-pack and extra-site controls and the sample-data preview switch.
  - When `viewingAs` is set: show the dark strip linking to `/admin/clients/:siteId`, and have every button show "This is their page, so this does nothing for you." without calling the API.
- [ ] **Step 4: Run** the tests. Expected: PASS. Check in the browser as an admin on a client site and as the client.
- [ ] **Step 5: Commit** "Billing shows what's included; admins see a client's real Billing page".

### Task 7: No prices on slatecms.co.uk, no tiers left

**Files:**
- Delete:
  - `app/pages/pricing.vue`, `bespoke.vue`, `about.vue`, `contact.vue`, `get-started.vue`, and `app/pages/compare/`, `features/`, `websites-for/`
  - `app/components/marketing/MkPlans.vue` and any `Mk*` component nothing else uses
  - `shared/utils/marketingCompare.ts`, `marketingSectors.ts`, `offers.ts`, and the marketing data only those pages used
  - `server/api/public/apply.post.ts`, `founding.get.ts` and `interest.post.ts` if nothing else calls them (grep first; the enquiry form uses `server/api/marketing/enquiry.post.ts`)
- Modify:
  - `app/pages/guides/[slug].vue`: the CTA box drops "from £… a month"; it says "Tell us about your business" and links to `/`
  - `app/pages/terms.vue`: section 4 says the price, how often and what's included are agreed with Slate and shown on Billing. No founding offer, packs, extra sites or free-domain tier rule. Every rewritten line is listed in the final message for Dan to check.
  - `app/pages/sites/[siteId]/integrations.vue`: shows "Ask us" instead of a tier name
  - `server/api/sites/index.post.ts`: the over-limit message
  - `app/middleware/marketing.ts`, `app/router.options.ts`, the sitemap and `MkFooter`/`MkHeader` links to removed pages
  - `content/help/*.md`: salon-booking, buy-a-domain, write-a-blog-post, add-a-form, calendly-booking, send-replies-to-slack-or-mailchimp, food-and-drink-menus. "On the Business plan" becomes "if it's included in your plan (see Billing)". Then regenerate `server/utils/helpFiles.generated.ts` with its script.
  - `tests/unit/marketing.test.ts`: drop the tests for the removed data
- Keep: `index.vue` (enquiry landing), guides, help, privacy, terms, login, forgot and reset password, invite, signup (invited people use it), welcome, review, account.

- [ ] **Step 1: Write the failing test.** A unit test that walks `app/pages`, `app/components`, `content/help` and `shared/utils` and fails on `Starter`, `Business plan`, `Studio plan` or `£\d+ a month` outside `shared/utils/included.ts` and the tests themselves.
- [ ] **Step 2: Run** it. Expected: FAIL, listing the files.
- [ ] **Step 3:** Delete and rewrite as above until it passes. Then `rg "findPlan|PLANS|PAGE_PACK|TRIAL_PLAN|BESPOKE|FOUNDING"` should return nothing, and you can remove what's left in `shared/utils/plans.ts`: keep `BillingStatus`, `BillingInterval`, `BillingSummary`, `formatPence`, `formatGB`, `TRIAL_DAYS`.
- [ ] **Step 4: Run** `yarn test`. Expected: PASS. Check on 3006 with `NUXT_PUBLIC_MAINTENANCE=true` that `/`, `/guides`, one guide, `/help`, `/terms` and `/privacy` load, and `/pricing` is 404.
- [ ] **Step 5: Commit** "slatecms.co.uk: landing page, guides and help only; no prices or plan names anywhere".

### Task 8: Docs, full checks, rollout

**Files:**
- Modify: `docs/plan.md` (a "Client agreements (29 Dec 2026)" section; mark old billing extras and page packs as replaced), `CLAUDE.md` (the Plan limits line: `requireWithinPlan(site, included => …)`, what's included is in `shared/utils/included.ts` and set per client in Admin › Clients), `docs/services.md` if it names tier prices

- [ ] **Step 1: Run** `yarn typecheck` (expect 0 errors), `yarn test` (expect all to pass), and the API tests `clientBilling`, `adminBilling`, `adminClients`, `content`, `form-email` and `events` on 3006 (expect all to pass).
- [ ] **Step 2:** Take screenshots of Admin › Clients, a client page, the client's Billing as the client and as an admin, a guide page and terms.
- [ ] **Step 3:** Commit on branch `client-agreements` and `git merge --no-ff` into main. Don't push.
- [ ] **Step 4: Rollout, with Dan:**
  1. Ask Dan to OK `yarn db:migrate:prod`, then run it.
  2. Ask Dan to OK the live backfill. Run `scripts/backfill-included.ts --prod` dry, show him the report and any subscriptions with page-pack or extra-site items, then run it with `--apply`.
  3. Dan pushes.
  4. Dan reviews any listed subscriptions in Admin › Clients and saves their agreement (from the next payment) to fold them into one price.
  5. `yarn stripe:setup` with the live key, to make the Slate website product.
