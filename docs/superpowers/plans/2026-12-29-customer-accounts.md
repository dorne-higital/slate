# Customer accounts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Customers of a client's site sign in by email link to see and cancel their bookings, behind a per-client switch only Dan can turn on.

**Architecture:** Own tables for customers, sessions and sign-in links, keyed by site; an httpOnly cookie on the client's host; bookings found by the email saved on each form reply. Pure rules in `shared/utils/customers.ts`, server helpers in `server/utils/customers.ts`, public routes under `/api/public/account/*`, CMS routes under `/api/sites/[siteId]/customers/*`.

**Tech Stack:** Nuxt 4, Nitro on Workers, Drizzle over Neon HTTP, vitest.

**Spec:** docs/superpowers/specs/2026-12-29-customer-accounts-design.md

## Global Constraints

- 4-space indent, single quotes, no semicolons, no trailing commas; exported array literals last with a doc comment.
- Every customer route: site from `resolveTenant(event)`, 404 unless `customerAccountsOn(site)`; state-changing ones call `requireSameOriginHost(event)`.
- Every CMS route: `requireSiteAccess(event, siteId, 'viewer' | 'editor')` first.
- Customer responses: `cache-control: private, no-store`.
- Copy: sentence case, no exclamation marks, errors say what to do next.
- Migrations only add. Tests on dev DB via the 3006 test server.

## Review Focus

1. A session cookie from site A used on site B → must be treated as signed out (sessions carry site_id; checked).
2. Sign-in link used twice, or after 30 minutes → refused with "That link has expired. Ask for a new one."
3. Cancelling someone else's booking by reply id → 404 (reply must match site, event, and the customer's email).
4. Dan's switch off after a site turned accounts on → account pages 404, CMS Customers hidden, data kept.
5. A booking made with mixed-case or padded email → still found (`form_replies.email` lowercased and trimmed).

---

### Task 1: Dan's switch

**Files:** Modify `shared/utils/included.ts`, `app/pages/admin/clients/[siteId].vue` (if switches aren't driven by INCLUDED_FIELDS), Test `tests/unit/plans.test.ts` or a new `tests/unit/included.test.ts`.

**Interfaces:** Produces `Included.customerAccounts: boolean`.

- [ ] Test: `cleanIncluded({})` gives `customerAccounts: false`; `cleanIncluded({ customerAccounts: true }).customerAccounts === true`; `COMPED_INCLUDED.customerAccounts === true`; `includedRows({...DEFAULT_INCLUDED, customerAccounts: true})` contains `'Customer accounts'`. Run, watch fail.
- [ ] Add the field (DEFAULT false, COMPED true, `includedFromTier` false), bool cleaning, row, and `{ key: 'customerAccounts', label: 'Customer accounts', kind: 'switch' }` in INCLUDED_FIELDS. Run, pass. Commit.

### Task 2: Pure rules

**Files:** Create `shared/utils/customers.ts`, Test `tests/unit/customers.test.ts`.

**Interfaces (produces):**
- `interface CustomerSettings { on: boolean, signIn: 'link' | 'button' | 'none', cancel: boolean, cancelHours: number, prefill: boolean }`
- `cleanCustomerSettings(v: unknown): CustomerSettings` — defaults `{ on: false, signIn: 'link', cancel: true, cancelHours: 24, prefill: true }`, cancelHours whole 0–720.
- `normaliseEmail(v: unknown): string` — trimmed, lowercased, '' unless it looks like an email.
- `customerInitials(name: string, email: string): string` — up to 2 letters, uppercase.
- `type BookingState = 'held' | 'confirmed' | 'cancelled' | 'released'`; `bookingState(r: { eventReleased: boolean, eventConfirmedAt: Date | string | null, eventCancelledAt: Date | string | null }): BookingState`.
- `cancelAllowed(key: string, s: CustomerSettings, now: string /* ukNow() */): boolean` — key "YYYY-MM-DDTHH:MM"; true when `s.cancel` and start is more than `cancelHours` after now.

- [ ] Tests for each, including cancelHours 0 (allowed until it starts), past keys false, `normaliseEmail(' Sam@X.com ')==='sam@x.com'`. Watch fail, implement, pass, commit.

### Task 3: Schema and migration

**Files:** Modify `db/schema.ts`; generate `db/migrations/0046_*.sql` and append the email backfill; modify `server/utils/formReplies.ts` to set `email` on insert.

**Interfaces (produces):** `schema.customers`, `schema.customerSessions`, `schema.customerSignIns`, `formReplies.email`, `formReplies.eventCancelledAt`, `sites.customers` (jsonb, nullable).

- [ ] Add tables/columns per spec, `yarn db:generate`, append to the SQL:
  `UPDATE form_replies r SET email = lower(trim(r.data ->> f.label)) FROM (SELECT DISTINCT ON (id) id, fld ->> 'label' AS label FROM forms, jsonb_array_elements(fields) fld WHERE fld ->> 'kind' = 'email') f WHERE f.id = r.form_id AND r.email IS NULL;`
- [ ] `yarn db:migrate` (dev). Set `email: normaliseEmail(...)` in acceptFormReply. Typecheck. Commit.

### Task 4: Server helpers and emails

**Files:** Create `server/utils/customers.ts`; modify `shared/utils/siteEmails.ts`, `server/utils/customerEmails.ts`; Test `tests/unit/siteEmails.test.ts` (existing or new).

**Interfaces (produces):**
- `customerAccountsOn(site): Promise<boolean>`; `requireCustomerSite(event): Promise<Site>` (tenant + on, else 404).
- `requireSameOriginHost(event)` — 403 unless Origin's host equals the request Host.
- `sendSignInLink(event, site, email): Promise<void>` (limits, token, email); `useSignInToken(site, token): Promise<Customer | null>` (marks used, makes the customer if new).
- `startCustomerSession(event, site, customer)`, `currentCustomer(event, site): Promise<Customer | null>`, `endCustomerSession(event)`, `requireCustomer(event, site)` (401 "Sign in to see this.").
- `customerBookings(siteId, email): Promise<CustomerBooking[]>` with `{ id, eventPageId, event, path, summary, key, date, places, state, confirmedAt, upcoming }`.
- `CustomerEmailKey` gains `'accountSignIn' | 'eventCancelled'`; `EmailContext` gains `signInUrl?: string, accountUrl?: string`; `buttonTo` accepts `'account'` and `'signin'`; accountSignIn always `on`.
- `notifyCustomerCancelled(event, site, booking, customer)` to `siteContact(site)`.

- [ ] Test (unit): `cleanSiteEmails({}).emails.accountSignIn.on === true` even if sent `on:false`; `renderCustomerEmail` with `buttonTo: 'signin'` links `signInUrl`. Watch fail, implement, pass. Commit.

### Task 5: Public account API

**Files:** Create `server/api/public/account/{sign-in-link.post,sign-in.post,me.get,details.put,sign-out.post,delete.post}.ts`, `server/api/public/account/bookings/[replyId]/cancel.post.ts`; Test `tests/api/customerAccounts.test.ts`.

- [ ] API tests first (against 3006, a test site with Dan's switch on via SQL in the helper and `customers.on`): link request answers ok for any email; using the token (read from `customer_sign_ins` is impossible as it's hashed, so the test helper inserts a known token hash) signs in and `me` returns bookings; token reuse → 400; cookie from another site → 401; cancel own booking → state cancelled and places freed; cancel another email's reply → 404; feature off → 404; cross-origin POST → 403.
- [ ] Implement routes; pass; commit.

### Task 6: Client-site pages

**Files:** Create `app/pages/_site/account/index.vue`, `app/pages/_site/account/sign-in.vue`; modify `server/api/public/page.get.ts` (adds `customers: { signIn } | null`), `app/components/SiteHeader.vue` / `SiteShell.vue` (Sign in or initials), form block (prefill).

- [ ] Build to the canvas boards; check in the browser on `{slug}.localhost:3006`: sign in, account, cancel, details, sign out, phone width. Commit.

### Task 7: CMS API

**Files:** Create `server/api/sites/[siteId]/customers/index.get.ts` (list, totals, `?format=csv`), `[customerId].get.ts`, `[customerId].patch.ts` (notes), `[customerId].delete.ts`, `[customerId]/sign-out.post.ts`, `server/api/sites/[siteId]/customers-settings.put.ts`; modify `events/[eventId]/people.get.ts` (customerId per person). Extend `tests/api/customerAccounts.test.ts`.

- [ ] Tests: viewer can list, can't change; settings `on:true` → 402 with switch off; list totals; remove account keeps replies. Implement, pass, commit.

### Task 8: CMS pages

**Files:** Create `app/pages/sites/[siteId]/customers/index.vue`, `[customerId].vue`; modify `CmsSidebar.vue`, `settings.vue`, `emails.vue`, `events.vue` (People names link).

- [ ] Build to the boards; browser check; commit.

### Task 9: Docs and rollout notes

- [ ] `docs/plan.md` section; help page for customers if help has a per-section page; CLAUDE.md access-control line for customer sessions. Full typecheck, unit tests, API tests for touched files. Commit, merge `--no-ff`. Rollout: `db:migrate:prod` (0046) before pushing.
