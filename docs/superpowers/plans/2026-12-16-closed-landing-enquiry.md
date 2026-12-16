# Closed site enquiry landing page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** While slatecms.co.uk is closed, its home page is a landing page with a chat-style project enquiry form and a Sign in button, and people with accounts can sign in and use the CMS.

**Architecture:** The enquiry form is a normal Slate form named "Project enquiry" on the marketing (guides) site, served and accepted by new `/api/marketing/enquiry` routes that mirror `/api/marketing/contact`. The closed home page component is rewritten as the landing page and renders the existing `FormChat`. The maintenance middleware opens log in, password reset and the app to signed-in users.

**Tech Stack:** Nuxt 4, Nitro, Drizzle on Neon, vitest.

**Spec:** `docs/superpowers/specs/2026-12-16-closed-landing-enquiry-design.md`

## Global Constraints

- CLAUDE.md style: 4-space indent, single quotes, no semicolons, no trailing commas, scoped CSS.
- Copy: plain words, sentence case, no exclamation marks, no maintenance or "tidy up" wording on the page.
- Sign-up stays closed (`/signup`, `/get-started`, `/api/signup`, `/api/auth/sign-up/*` → home or 503).
- Budget options exactly: `Less than £100`, `£100–250`, `£250–500`, `£500–750`, `£750–1,000`, `£1,000+`, `Not sure`.
- Production data changes (creating the form on the live guides site) only after dev is verified; never `db:migrate:prod` (none needed).

## Review Focus

- No "Project enquiry" form on the guides site → page still renders, form area says to email hello@slatecms.co.uk (GET returns `available: false`).
- A signed-in non-admin opening a marketing page (e.g. `/pricing`) → still sent home.
- A signed-in user still can't sign up a new account (`/api/auth/sign-up/email` → 503).
- Robot check fails on send → chat shows the error and lets them try again.
- Phone width: chat and hero readable at 390px.

---

### Task 1: Maintenance gate opens sign in

**Files:**
- Modify: `server/middleware/maintenance.ts`
- Test: `tests/api/maintenance.test.ts`

- [ ] **Step 1: Update the tests** in `tests/api/maintenance.test.ts`:
  - home: `status 200`, body contains `Sign in` and `Tell us about your project` (replace the 503 test).
  - "sends every other page home": list becomes `['/signup', '/get-started', '/pricing', '/bespoke', '/admin', '/sites']` (log in and forgot password removed).
  - new `it('opens log in to everyone, never sign-up')`: `GET /login` and `GET /forgot-password` → 200; `POST /api/auth/sign-in/email` → not 503; `POST /api/auth/sign-up/email` and `/api/signup` → 503.
  - new `it('takes project enquiries')`: `GET /api/marketing/enquiry` → 200 JSON with `available` boolean.
  - keep the door test, minus the `/login`-only assertions that no longer hold.
- [ ] **Step 2: Implement** in `maintenance.ts`:
  - `DOOR_PAGES`/`DOOR_API` become open to everyone (rename `SIGN_IN_PAGES`, `SIGN_IN_API`); add `/api/marketing/enquiry` to an always-open list.
  - After the admin check: a signed-in user (`getSessionUser`) passes for `/sites`, `/account`, `/welcome`, `/invite/**`, `/help/**` pages and any `/api/` path except `/api/signup` and `/api/auth/sign-up`.
  - Door keeps working (sets cookie, redirects to `/login`).
  - Update the header comment.
- [ ] **Step 3: Run** a maintenance server (`NUXT_PUBLIC_MAINTENANCE=true NUXT_MAINTENANCE_DOOR=local-test-door-1234567 NUXT_TURNSTILE_SITE_KEY/secret test keys npx nuxt dev --port 3005`) and `TEST_MAINTENANCE_URL=http://localhost:3005 TEST_MAINTENANCE_DOOR=local-test-door-1234567 npx vitest run tests/api/maintenance.test.ts`. Expected: pass (home test passes after Task 3).
- [ ] **Step 4: Commit.**

### Task 2: Enquiry form API

**Files:**
- Modify: `server/utils/marketing.ts` (or the file holding `marketingContactForm`)
- Create: `server/api/marketing/enquiry.get.ts`, `server/api/marketing/enquiry.post.ts`
- Create: `scripts/seed-enquiry-form.mjs`

**Interfaces:**
- Produces: `marketingEnquiryForm(siteId: string)` → the guides site's form named "Project enquiry" (case and spacing ignored) or `null`. `GET /api/marketing/enquiry` → `{ available: boolean, form: FormDefinition | null }`. `POST /api/marketing/enquiry` body `FormSubmission & { turnstile?: string }` → `{ ok, message }`, page recorded as `/`.

- [ ] **Step 1:** Implement both routes mirroring `contact.get.ts` / `contact.post.ts` (POST: 503 "The enquiry form isn’t working right now. Please email hello@slatecms.co.uk instead." when missing; Turnstile check).
- [ ] **Step 2:** `scripts/seed-enquiry-form.mjs <DATABASE_URL env name>`: inserts the "Project enquiry" form on `NUXT_MARKETING_SITE_ID` if none exists, with the spec's ten questions (kinds: text, email, phone, text, select, text, select, select, select, textarea; chat questions phrased conversationally, e.g. "Nice to meet you, {firstName}. What’s the best email to reach you on?"), submit label `Send enquiry`, success message `Thanks, we’ll be in touch within a day with some thoughts and a rough price.` Notification to the site owner as the Contact form does (copy its notify settings).
- [ ] **Step 3:** Run it on dev; `curl localhost:3001/api/marketing/enquiry` → `available: true`, 10 fields.
- [ ] **Step 4: Commit.**

### Task 3: Landing page

**Files:**
- Modify: `app/components/ClosedForMaintenance.vue` (rewrite as the landing page; keep name so `index.vue` is untouched)

- [ ] **Step 1:** Page: header with `BrandMark` and a `Sign in` link-button to `/login`; hero (eyebrow "Websites, built for you", h1 "Tell us about your project.", lead in the bespoke page's voice); card holding `FormChat` (name "Slate", status "We usually reply within a day") fed by `GET /api/marketing/enquiry`, `send` posting answers + `website` honeypot + `startedAt` + Turnstile token; `@switch` shows a plain form fallback (reuse the contact page's field rendering). `available: false` → "Email hello@slatecms.co.uk". Status 200, indexable, title "Websites built for you | Slate".
- [ ] **Step 2:** Screenshot at 1280 and 390 on a maintenance dev server; send one enquiry on dev and see it in the guides site's inbox.
- [ ] **Step 3:** `yarn test`, `yarn typecheck`, maintenance API tests. Commit.

### Task 4: Live

- [ ] **Step 1:** Run the seed script against production (`PROD_DATABASE_URL_UNPOOLED`). Check form exists.
- [ ] **Step 2:** Tell Dan to push; after deploy, check slatecms.co.uk shows the page and `/login` loads.
