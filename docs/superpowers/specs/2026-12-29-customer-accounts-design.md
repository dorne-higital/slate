# Customer accounts — design

Date: 29 Dec 2026. Designs: "Slate customer accounts" canvas (https://claude.ai/artifact/U8XRM7beYRzRY4e13w2twZ), boards Site · Sign in, Site · Your account, Site · Account on a phone, CMS · Customers, CMS · One customer, CMS · Turning it on.

## Intent

People who book places on a client's site (classes, workshops, events) get an account on that site: they sign in with an email link, see their bookings, cancel within the client's time limit, and keep their details filled in on booking forms. The client sees their customers in the CMS. It makes Slate worth more to class and venue clients, and the account page is where orders and payments go later.

Dan charges more for it, so **only Dan can make it available**: a switch in each client's agreement (Admin › Clients › What's included), off for everyone to start with. The client then turns it on for their site.

## Goals

- Dan's switch, `customerAccounts`, on `Included` (off by default, on for comped sites). Changing it never changes a price.
- Client's own switch and options in Settings, only shown when Dan's switch is on.
- On the client's site: Sign in (email link), Your account (Upcoming/Past bookings, Cancel, Your details, Sign out, Delete my account), a phone layout, and a header sign-in link or button.
- In the CMS: Customers (list, counts, search, filters, spreadsheet) and a page per customer (bookings with Confirm/Give back, notes, form replies, Sign out everywhere, Remove account).
- Emails: Account: your sign-in link (always on), Event: you cancelled (to the customer), A customer cancelled (to the site).

## Non-goals

- Payments, orders and receipts (planned next, separately). The account page leaves room for an Orders tab.
- Passwords, social sign-in, or customers seeing anything except their own bookings on that one site.
- Waiting lists. Customers booking without a form (the event form stays the way to book).
- A customer account working across several client sites.

## Anti-goals

- A customer ever reaching the CMS, another site's data, or someone else's bookings.
- Anyone being able to sign in as someone else. The emailed link is the only way in.
- The feature showing anywhere for a client Dan hasn't switched on, or a client losing anything if Dan switches it off (customers and bookings are kept; the account pages just stop).
- Waking the database on ordinary page visits. Only account actions and sign-ins touch it.
- Breaking a client's existing pages or forms. No live site has a page at /account today (checked).

## Constraints

- Multi-tenant: everything keyed by `site_id`; never queried without the site from the Host (`resolveTenant`).
- Client-site pages are cached at the edge for anyone without a CMS session cookie (`edgeCacheRules.ts`). Personal things (header initials, form pre-fill) therefore come from the browser, never from the cached HTML. Account pages and account API answers are `private, no-store`.
- `/api/public/*` skips the same-origin check, so every state-changing customer route checks Origin against the Host itself.
- Neon HTTP driver: no interactive transactions; use `db.batch`.
- No column renames or removals. Copy: sentence case, plain words, no exclamation marks.

## Approaches

1. **Customers as their own table, sessions as our own cookie (chosen).** `customers`, `customer_sessions`, `customer_sign_ins`, keyed by site. Simple, isolated from CMS logins, works on custom domains.
2. Better Auth users with a "customer" flag. Rejected: CMS and customers would share one user table and cookie, so a mistake could give a customer CMS access, and Better Auth's cookie is set for Slate's own host, not clients' custom domains.
3. No accounts, just a "manage my booking" link in each email. Rejected: doesn't give the account page the designs show or the home for payments later.

## Decisions

### Data (migration 0046)

- `customers`: id, site_id, email (lowercase, trimmed), name, phone, notes (the site's private notes), created_at, last_seen_at. Unique (site_id, email).
- `customer_sessions`: id, customer_id (cascade), site_id, token_hash, created_at, expires_at (30 days, renewed on use once a day at most), user_agent (short, for nothing but support).
- `customer_sign_ins`: id, site_id, email, token_hash, sender_hash, created_at, expires_at (30 minutes), used_at.
- `form_replies.email` (lowercase, from the form's first email field), set on every new reply; the migration fills it for existing replies. Index (site_id, email).
- `form_replies.event_cancelled_at`: when the customer cancelled. Cancelling also sets `event_released`, so the places go back.
- `sites.customers` jsonb: `{ on, signIn: 'link' | 'button' | 'none', cancel: boolean, cancelHours, prefill }`. Default off; `cleanCustomerSettings` cleans it. Defaults when turned on: signIn 'link', cancel true, cancelHours 24, prefill true.
- Tokens: 32 random bytes, base64url, sent once; only the SHA-256 hash is stored.

### Who counts as a customer

A customer row is made the first time someone uses a sign-in link (the design: "The same link makes your account"). Their bookings are the event replies on that site with the same `form_replies.email`, so bookings made before they had an account are there. Removing an account deletes the customer and their sessions; bookings and form replies stay.

### Whether it's on

`customerAccountsOn(site)` = Dan's switch on for the payer (`payerLimits(site).limits.customerAccounts`) and the site's own `customers.on`. Every customer route checks it and answers 404 when off. The site's settings save refuses `on: true` (402, with the ask-for-more message) when Dan's switch is off.

### On the client's site

- `/account` (Your account) and `/account/sign-in` (the page the email link opens) in `app/pages/_site/account/`. When accounts are off they show the site's normal "not found" page.
- Sign in: email box, "Email me a sign-in link". Always answers "Check your email…" (never says whether an account exists). Limits: 3 links per email per site in 30 minutes, 10 per sender in an hour, quietly not sent past that.
- The email link opens `/account/sign-in?t=…`, which goes straight on to `/api/public/account/link` to sign them in and land on /account (changed 30 Dec at Dan's ask: the button page felt janky). Email apps open links to check them first, so the link works as often as it's opened until its 30 minutes are up, rather than once. An expired link goes to `/account?link=expired`, which says so above the email box.
- Signed in: an httpOnly `slate_customer` cookie (host-only, Secure, SameSite=Lax, 30 days) and a readable `slate_customer_hi` cookie holding only their initials, for the header. Signing out clears both and deletes the session.
- Header: when on, "Sign in" as a link or button (per settings, or nothing); with `slate_customer_hi` present it shows their initials linking to /account. Done in the browser so cached pages stay the same for everyone.
- Your account: "Hello, {first}"; tabs Upcoming (n) and Past (n), each booking with date, event, status (Waiting to be confirmed / Confirmed / Cancelled / Given back), when, places, the event's summary, View the event, and Cancel (or Cancel request when not yet confirmed) with the confirm step from the design. Cancel shows only when the site allows it and it's more than `cancelHours` before the start; otherwise "To change this, get in touch" with the site's contact. Your details (name, phone; email shown, not editable). Sign out, Delete my account (with a confirm step on the page, not a browser dialog).
- Booking forms: when prefill is on and `slate_customer_hi` is present, the form block asks `/api/public/account/me` and fills the name, email and phone fields (by kind) that are still empty. A booking made while signed in is linked by email like any other.

### In the CMS

- Sidebar: Customers, after Events, only when `customerAccountsOn`.
- `/sites/{id}/customers`: totals (customers, new this month, with an upcoming booking), search by name or email, filters All / Upcoming booking / No bookings yet, columns Name and email, Next booking, Bookings ("6 · 2 upcoming"), Joined, Last signed in. Download as a spreadsheet (CSV). Viewer and up can see; editor and up can change.
- `/sites/{id}/customers/{customerId}`: name, email, phone, joined, last signed in, Email them (mailto). Bookings newest first with Confirm / Give back (the existing reply PATCH, so its emails still go). Notes (editor). Form replies: count of non-event replies from this email, linking to Forms. Sign out everywhere; Remove account (confirm on the page).
- Settings › a "Customer accounts" card, shown only when Dan's switch is on: On/off, Sign in in your header (A link / A button / Don't show), Customers can cancel their own bookings, up to N hours before it starts, Fill in name and email for signed-in customers. Save.
- Events › People: a person's name links to their customer page when they have an account.
- Emails: the list gains Account: your sign-in link (always on; subject, heading, message and button label editable; its button always goes to the sign-in link), Event: you cancelled (to the customer, on), and in To you, A customer cancelled (my call: fixed wording, always sent, to the same address as new form replies). Customer email buttons can also go to "My bookings" (`buttonTo: 'account'`).

### In Admin

- `Included.customerAccounts` (boolean). DEFAULT_INCLUDED false, COMPED true. Shown as a switch in What's included, in Defaults, and as "Customer accounts" in the client's Billing list when on.

## Left to the builder

Component structure, exact SQL, styling within the site's theme and the CMS's existing look, and the exact wording of empty states (following the brand sheet).
