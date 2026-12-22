# Admin-led billing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dan sets every client's plan (features, price or free, monthly or yearly, card or invoice) from Admin → Billing; clients see it in Billing and can cancel there with a reason.

**Architecture:** The agreed plan lives on the payer's `billing_accounts` row (the existing `custom_*` columns plus four new ones). Paid plans are Stripe subscriptions: card plans start when the client finishes a Stripe Checkout page with Dan's price, invoice plans are created straight away with `collection_method: send_invoice`. Free plans have no subscription; `accountStatus` treats them as active until a cancel date passes. Cancellations are logged in a new `billing_cancellations` table and emailed to admins.

**Tech Stack:** Nuxt 4, Nitro on Workers, Drizzle over Neon HTTP, Stripe REST via `server/utils/stripe.ts` (test key in `.env`).

**Spec:** `docs/superpowers/specs/2026-12-22-admin-led-billing-design.md`

## Global Constraints

- 4-space indent, single quotes, no semicolons, no trailing commas. Copy: sentence case, plain words, no exclamation marks, errors say what to do next.
- Never rename or remove database columns. New columns are nullable or have defaults.
- Dev Neon branch only. Migration 0041 goes to live only when Dan says so, before the code deploys.
- Prices in pence. Paid price £1–£10,000 (100–1,000,000). £0 means free. Days to pay an invoice 0–90, default 14. First payment date from today to a year ahead.
- Every admin route calls `requirePlatformAdmin(await requireUser(event))`; every site route calls `requireSiteAccess` first. Cancel and keep need the payer (`site.billingUserId === user.id`), role owner.
- Cancel reasons (keys → labels): `price` Too expensive, `usage` Not using it enough, `switching` Moving to another provider, `closing` Closing or pausing the business, `missing` Missing something I need, `other` Something else.
- A free plan's cancel ends it 14 days later (`FREE_PLAN_NOTICE_DAYS = 14`).

## Review Focus

1. A first payment date less than 48 hours away on a card plan: Stripe Checkout refuses a `trial_end` that close, so the client is charged on the day instead, with no error (test in Task 3).
2. Switching a running plan to card when the client has no saved card: a clear error and nothing changes (test in Task 2).
3. Changing monthly ↔ yearly "from the next payment": Stripe can't, so a clear error asking for "Straight away" (test in Task 2).
4. A subscription that ends (cancel reached, or ended by Dan) must not bring back "Set up your payments": the agreed plan is cleared when the subscription ends (test in Task 2).
5. A free plan cancelled: still active until the end date, paused after it, and "Keep my plan" before then restores it (test in Task 3).

---

### Task 1: Shared rules and the database

**Files:**
- Create: `shared/utils/billingPlan.ts`
- Modify: `db/schema.ts` (billing_accounts columns, new `billingCancellations` table), `shared/utils/plans.ts` (`BillingSummary`)
- Create: `db/migrations/0041_*.sql` (via `yarn db:generate`)
- Test: `tests/unit/billingPlan.test.ts`

**Interfaces:**
- Produces (shared, auto-imported):
  - `type Collection = 'card' | 'invoice'`
  - `interface AgreedPlan { plan: PlanKey, interval: BillingInterval | null, amount: number, collection: Collection | null, daysUntilDue: number | null, firstPaymentAt: string | null, free: boolean }`
  - `interface PlanInput { plan: PlanKey, interval: BillingInterval, amount: number, collection: Collection, daysUntilDue: number, firstPaymentAt: Date | null, when: 'next' | 'now', email: boolean }`
  - `cleanPlanInput(body: unknown, now?: Date): { ok: true, value: PlanInput } | { ok: false, message: string }`
  - `CANCEL_REASONS: { key: string, label: string }[]`, `FREE_PLAN_NOTICE_DAYS = 14`
  - `BillingSummary` gains `agreed: AgreedPlan | null` and `waitingForCard: boolean`
- Schema: `billingAccounts.collection` text, `.daysUntilDue` integer, `.firstPaymentAt` timestamptz, `.freePlan` boolean not null default false. `billingCancellations { id uuid pk, userId text → user (cascade), siteId uuid → sites (set null), reason text not null, comment text, keptBy text, endsAt timestamptz, undoneAt timestamptz, createdAt timestamptz default now }`.

- [ ] **Step 1: Write the failing tests**

```ts
describe('cleanPlanInput', () => {
    const now = new Date('2026-12-22T10:00:00Z')
    it('accepts a card plan with defaults', () => {
        const r = cleanPlanInput({ plan: 'business', interval: 'month', amount: 1900 }, now)
        expect(r).toEqual({ ok: true, value: { plan: 'business', interval: 'month', amount: 1900, collection: 'card', daysUntilDue: 14, firstPaymentAt: null, when: 'next', email: true } })
    })
    it('treats 0 as free', () => expect(cleanPlanInput({ plan: 'starter', interval: 'year', amount: 0 }, now)).toMatchObject({ ok: true, value: { amount: 0 } }))
    it('refuses 1 to 99 pence and over £10,000', () => {
        expect(cleanPlanInput({ plan: 'starter', interval: 'month', amount: 50 }, now)).toEqual({ ok: false, message: 'Enter £0 for free, or a price between £1 and £10,000' })
        expect(cleanPlanInput({ plan: 'starter', interval: 'month', amount: 1_000_001 }, now).ok).toBe(false)
    })
    it('refuses an unknown plan or period', () => expect(cleanPlanInput({ plan: 'gold', interval: 'week', amount: 100 }, now)).toEqual({ ok: false, message: 'Pick the features and how often they pay' }))
    it('keeps days to pay within 0 to 90', () => expect(cleanPlanInput({ plan: 'starter', interval: 'month', amount: 100, collection: 'invoice', daysUntilDue: 400 }, now)).toMatchObject({ value: { daysUntilDue: 90 } }))
    it('refuses a first payment in the past or over a year away', () => {
        expect(cleanPlanInput({ plan: 'starter', interval: 'month', amount: 100, firstPaymentAt: '2026-12-01' }, now)).toEqual({ ok: false, message: 'Pick a first payment date from today to a year ahead' })
        expect(cleanPlanInput({ plan: 'starter', interval: 'month', amount: 100, firstPaymentAt: '2028-01-01' }, now).ok).toBe(false)
    })
    it('reads a first payment date as midday UK time on that day', () => expect(cleanPlanInput({ plan: 'starter', interval: 'month', amount: 100, firstPaymentAt: '2027-01-05' }, now)).toMatchObject({ value: { firstPaymentAt: new Date('2027-01-05T12:00:00Z') } }))
    it('treats today as no date', () => expect(cleanPlanInput({ plan: 'starter', interval: 'month', amount: 100, firstPaymentAt: '2026-12-22' }, now)).toMatchObject({ value: { firstPaymentAt: null } }))
})
it('has the six cancel reasons', () => expect(CANCEL_REASONS.map(r => r.key)).toEqual(['price', 'usage', 'switching', 'closing', 'missing', 'other']))
```

- [ ] **Step 2: Run `npx vitest run tests/unit/billingPlan.test.ts`** — expected FAIL (cleanPlanInput not defined).
- [ ] **Step 3: Implement `shared/utils/billingPlan.ts`**, add the schema columns and table, extend `BillingSummary`, run `yarn db:generate` then `yarn db:migrate` (dev).
- [ ] **Step 4: Run the unit tests** — expected PASS; `yarn db:migrate` reports 0041 applied.
- [ ] **Step 5: Commit** — `git commit -m "Admin-led billing: plan rules and tables"`.

### Task 2: Admin sets, changes and ends a client's plan

**Files:**
- Modify: `server/utils/billing.ts` (`accountStatus`, `accountPlan`, `summary`, `syncSubscription`, every `findPlan(account?.plan)`), `server/utils/adminBilling.ts`, `server/utils/notify.ts`
- Create: `server/api/admin/billing/sites/[siteId]/plan.put.ts`, `.../end.post.ts`, `.../keep.post.ts`, `server/api/admin/billing/attention.get.ts`
- Delete: `server/api/admin/billing/sites/[siteId]/price.put.ts`, `price.delete.ts` (replaced by plan.put / end.post)
- Modify: `server/api/admin/billing/sites/[siteId]/index.get.ts` (adds `cancellations`)
- Test: `tests/api/adminBilling.test.ts`

**Interfaces:**
- Consumes: Task 1's `cleanPlanInput`, `AgreedPlan`, `FREE_PLAN_NOTICE_DAYS`.
- Produces:
  - `accountPlan(account): PlanKey | null` — `customPlan` when `freePlan`, else `account.plan`.
  - `accountStatus`: platform admin or no account → comped (unchanged); `freePlan` → `'active'`, or `'expired'` once `cancelAtPeriodEnd` and `currentPeriodEnd` has passed; the rest unchanged.
  - `agreedPlanOf(account): AgreedPlan | null` (exported from billing.ts, used by `summary`); `waitingForCard` = agreed, not free, collection card, no subscription.
  - `setClientPlan(site, input: PlanInput): Promise<{ user, outcome: 'waiting' | 'started' | 'free' | 'changed' }>` in adminBilling.ts.
  - `endClientPlan(userId, when: 'now' | 'period')`, `keepClientPlan(userId)` in adminBilling.ts (keep is shared with Task 3).
  - `sendPlanEmail(to, siteName, siteId, outcome, agreed: AgreedPlan)` in notify.ts.
  - `GET /api/admin/billing/attention` → `{ trials: { siteId, siteName, name, email, trialEndsAt }[], cancellations: { id, siteId, siteName, name, email, reason, comment, keptBy, endsAt, undoneAt, createdAt }[] }`.

Rules for `setClientPlan` (Stripe calls through `adminStripe`):
- Payer: `billableUser(site)`; a Slate-covered site makes the owner the payer with `startTrial` (as `setSpecialPrice` did). `ensureCustomer`.
- Paid: a new Stripe price on the plan's product (`listPrice(plan, interval).product`), metadata `slate_plan`, `slate_special: '1'`, `userId`; the old `customPriceId` is archived. Store `custom*`, `collection`, `daysUntilDue`, `firstPaymentAt`, `freePlan: false`, `cancelAtPeriodEnd: false`.
- No running subscription, card → outcome `waiting`; if `firstPaymentAt` is later than `trialEndsAt`, `trialEndsAt = firstPaymentAt`.
- No running subscription, invoice → `POST subscriptions { customer, items: [{ price }], collection_method: 'send_invoice', days_until_due, trial_end: firstPaymentAt (unix) if set, metadata: { userId } }`, then `syncSubscription` → `started`.
- Running subscription → swap the plan line's price; `when: 'next'` uses `proration_behavior: 'none'`, `'now'` uses `'always_invoice'`. An interval change with `when: 'next'` → 400 `Changing how often they pay starts a new period today. Pick "Straight away".` A collection change → `POST subscriptions/{id} { collection_method, days_until_due }`; to card with no default payment method on the subscription or customer → 400 `They have no card saved yet. Keep them on invoice, or ask them to add a card first.`, checked before anything changes → `changed`.
- Free → cancel any running subscription at once (no proration), `freePlan: true`, `custom*` with amount 0, `cancelAtPeriodEnd: false` → `free`.
- `input.email` → `sendPlanEmail`.
- `syncSubscription`: when the subscription has ended, also null the `custom*`, `collection`, `daysUntilDue`, `firstPaymentAt` columns unless `freePlan` (a free plan is untouched apart from `stripeSubscriptionId`).
- `endClientPlan`: subscription → `DELETE subscriptions/{id}` (now) or `cancel_at_period_end: true` (period); free → now: `freePlan: false`, `trialEndsAt: new Date(0)`, agreed columns nulled; period: `currentPeriodEnd` = now + 14 days, `cancelAtPeriodEnd: true`. Waiting card plan → archive the price and null the agreed columns.

- [ ] **Step 1: Write the failing API tests** (each makes an account with `newAccount`, an admin with `makeAdmin`, cleans up Stripe customers it made):
  - `non-admins get 404` from `PUT .../plan`, `POST .../end`, `GET /api/admin/billing/attention`.
  - `a free plan applies at once`: PUT `{ plan: 'business', interval: 'month', amount: 0, email: false }` → 200 `{ outcome: 'free' }`; client `GET /api/sites/:id/billing` → `billing.status === 'active'`, `billing.plan === 'business'`, `billing.agreed.free === true`, `billing.limits.pagesPerSite === 20`.
  - `an invoice plan starts a send_invoice subscription`: PUT `{ plan: 'starter', interval: 'year', amount: 9900, collection: 'invoice', daysUntilDue: 30, firstPaymentAt: <today + 10 days>, email: false }` → `started`; the Stripe subscription has `collection_method === 'send_invoice'`, `days_until_due === 30`, `trial_end` on that day, price `unit_amount === 9900`, interval year; client billing `status === 'active'`, `waitingForCard === false`.
  - `a card plan waits for the card`: PUT card plan, amount 2500 → `waiting`; client billing `waitingForCard === true`, `agreed.amount === 2500`.
  - `changing the period from the next payment is refused` (on the invoice subscription, interval month, `when: 'next'`) → 400 with the message above; Stripe price unchanged.
  - `switching to card with no card is refused` → 400 with the message above; subscription still `send_invoice`.
  - `ending at the period end, then keeping`: POST end `{ when: 'period' }` → client billing `cancelAtPeriodEnd === true`; POST keep → false.
  - `ending now clears the plan`: POST end `{ when: 'now' }` → client billing `status === 'expired'`, `agreed === null`, `waitingForCard === false`.
- [ ] **Step 2: Run** `TEST_BASE_URL=http://localhost:3006 npx vitest run --config vitest.api.config.ts tests/api/adminBilling.test.ts` — expected FAIL (404 on the new routes).
- [ ] **Step 3: Implement** the helpers and routes above; `index.get.ts` adds `cancellations` for the payer.
- [ ] **Step 4: Run the API tests** — expected PASS.
- [ ] **Step 5: Commit** — `git commit -m "Admin-led billing: set, change and end a client's plan"`.

### Task 3: Client Billing: set up payments, cancel with a reason, keep

**Files:**
- Modify: `server/api/sites/[siteId]/billing/checkout.post.ts` (agreed plan only), `server/utils/notify.ts` (trial reminder wording; `sendCancelAlert`), `server/utils/applications.ts` / welcome email wording, `scripts/stripe-setup.ts` (portal: no plan change, no cancel)
- Create: `server/api/sites/[siteId]/billing/cancel.post.ts`, `server/api/sites/[siteId]/billing/keep.post.ts`
- Test: `tests/api/clientBilling.test.ts`

**Interfaces:**
- Consumes: `agreedPlanOf`, `keepClientPlan`, `CANCEL_REASONS`, `FREE_PLAN_NOTICE_DAYS`.
- `POST billing/checkout` (no body): 400 `Slate will set up your plan with you. Get in touch if you’d like to start.` unless `waitingForCard`. Checkout session: `mode: subscription`, the agreed price, `payment_method_collection: 'always'`, `subscription_data: { metadata: { userId }, trial_end }` only when `firstPaymentAt` is at least 48 hours away, no discounts or code box.
- `POST billing/cancel { reason, comment?, keptBy? }` → `{ endsAt }`. 400 `Pick a reason` for an unknown key; comment and keptBy cut to 1000. Subscription → `cancel_at_period_end: true` then `syncSubscription`; free → 14 days. Inserts a `billing_cancellations` row, `alertPlatformAdmins('{site} cancelled', …)` with the reason label, comment, keptBy and end date. Already cancelling → returns the same `endsAt` without a second row.
- `POST billing/keep` → `{ ok: true }`; marks the latest open cancellation `undoneAt`, emails admins `{site} kept their plan`.
- Both: owner role and payer, else 403 `Only the person who pays for this site can do this`.
- Trial reminders: only accounts with `waitingForCard`; subject `Set up your Slate payments`, text says the date their site stays online until, button `Set up your payments`.

- [ ] **Step 1: Write the failing API tests:**
  - `checkout needs a plan from Slate`: a new account's `POST billing/checkout` → 400 with the message above.
  - `checkout uses Dan's price`: after an admin card plan of 2500 a month with `firstPaymentAt` 10 days ahead → 200 `{ url }` on `checkout.stripe.com`; the session (GET `checkout/sessions/{id}` with `expand[]=line_items`) has amount 2500 and `subscription_data` trial end set. With no first payment date → no trial end.
  - `cancel asks for a reason`: `{ reason: 'nope' }` → 400 `Pick a reason`.
  - `a free plan cancels 14 days out and can be kept`: free plan, cancel `{ reason: 'price', comment: 'Too dear', keptBy: 'A lower price' }` → `endsAt` 14 days ahead (±1 minute); billing still `active` with `cancelAtPeriodEnd`; the row exists with the reason; after setting `current_period_end` to the past in SQL, billing `status === 'expired'`; a fresh free plan, cancel, then keep → `cancelAtPeriodEnd === false` and the row has `undoneAt`.
  - `a second cancel adds no row`.
  - `only the payer can cancel`: an editor invited to the site → 403 (role) and a co-owner who isn't the payer → 403.
- [ ] **Step 2: Run** `... tests/api/clientBilling.test.ts` — expected FAIL.
- [ ] **Step 3: Implement** the routes and wording; update the portal config in `scripts/stripe-setup.ts` (`subscription_cancel` and `subscription_update` disabled) and run `yarn stripe:setup` against the test key.
- [ ] **Step 4: Run the API tests** — expected PASS.
- [ ] **Step 5: Commit** — `git commit -m "Admin-led billing: clients set up payments and cancel with a reason"`.

### Task 4: The screens

**Files:**
- Modify: `app/pages/admin/billing.vue`, `app/pages/sites/[siteId]/billing.vue`, `docs/plan.md`, help article on billing if any (`content/help/*billing*`, then `yarn help:index`)

**Interfaces:**
- Consumes: the routes and `BillingSummary.agreed` / `waitingForCard` above; `GET /api/admin/billing/attention`.

Admin → Billing, per client: the current plan in one line; a Plan form (features, price in £ with "0 for free", monthly or yearly, card or invoice with days to pay, first payment today or a date, from the next payment or straight away when a plan is running, "Email {name} about this" ticked); End plan (now or at the end of the period) with an inline confirm naming the date the site goes offline; Keep the plan when it's ending; their cancellations. Page top: "Needs you": trials ending in 7 days with no plan, and recent cancellations with reasons. Discount codes section removed from the page (routes kept). One-off invoices unchanged.

Client Billing: states comped, someone else pays, no plan yet ("Slate will set up your plan with you", trial or paused note), waiting for card (plan, price, first payment, "Set up your payments"), running (plan, price or Free, Card or Invoice within N days, next payment or end date, features, card with Change only for card plans, billing details, invoices, page packs), ending ("Your plan ends on {date} … Keep my plan"). Cancel: a "Cancel my plan" link opens a form: reason radios, "Anything else you’d like to tell us?", "Is there anything that would have kept you?", the end date, buttons "Cancel my plan" and "Keep my plan". The admin preview switch offers This site, Waiting for card, Paying, Paused. Plan grid, founding offer and discount wording removed.

- [ ] **Step 1: Build both screens**; `yarn typecheck` — expected clean.
- [ ] **Step 2: Check in the browser on port 3006** with a test client: set a card plan, set up payments with Stripe's test card 4242…, see the plan running, cancel with a reason, keep; set an invoice plan and a free plan. Screenshots at desktop and phone widths.
- [ ] **Step 3: Run all unit tests and the two API test files** — expected PASS.
- [ ] **Step 4: Commit** — `git commit -m "Admin-led billing: Admin and client Billing screens"`.

Before deploying: migration 0041 on live, `yarn stripe:setup` with the live key (portal change), and in Stripe's settings "Email finalized invoices to customers" and successful-payment receipts switched on, since Stripe sends the recurring invoices.
