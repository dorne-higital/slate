# Admin-led billing

22 Dec 2026. Dan: "given i have gone away from the self serve to a degree, i think the billing is slightly outdated."

## Why

Every client now comes through an application, Dan's own leads (social media, word of mouth) or a site Dan builds and hands
over. Nobody picks a plan for themselves. Today the plan sets both the features and the price, so a legacy or goodwill
client needs a special price or a discount code, and cancelling happens in Stripe's portal with no reason asked and no
word to Dan. No client is on a paid plan yet, so nothing has to be moved over.

## Goals

- From Admin → Billing, Dan sets each client's plan: the features (Starter, Business or Studio), their own price (any
  amount, or free), monthly or yearly, and how they pay.
- How they pay: **card** by default (they add it once from a link and Stripe takes each payment), or **invoice** for a
  client who asks (Stripe emails an invoice each period; they pay by card or bank transfer within the days Dan sets).
- Dan can change a client's plan later (an upgrade, a new price), from their next payment or straight away.
- One-off invoices stay, on the same client panel.
- Clients see their plan, price, next payment, card and invoices in Billing, and can cancel there. Cancel asks why and
  what would have kept them, ends the plan at the end of the period they've paid for, can be undone until then, and
  emails Dan the reason.

## Non-goals

- No self-serve plan picking, checkout or discount codes for clients (the codes are hidden, not deleted).
- No moving of existing subscriptions (there are none).
- The marketing site's pricing page is left alone (slatecms.co.uk is enquiry-led).
- Page packs and Studio extra sites keep working as they do.

## Anti-goals

- A client must never be charged an amount Dan didn't set, or charged before the first payment date he chose.
- A client's site must never go offline because of a billing change Dan made by mistake: ending a plan always asks first
  and says when the site goes offline.
- Cancelling must never take a site offline before the end of the period already paid for.

## Approaches considered

1. **Stripe subscriptions set up by admin (chosen).** Dan's settings become a Stripe price and subscription; Stripe sends
   renewals, receipts, reminders and failed-payment emails, as now. Card clients add their card through a Stripe Checkout
   page opened from their Billing page (a link in an email takes them there). Least new code, and the payment side stays
   in Stripe where it's tested.
2. Slate keeps its own schedule and sends its own invoices, using Stripe only to take payments. Full control of wording,
   but renewals, retries, reminders and receipts would all be rebuilt.
3. Stripe invoices only (no subscriptions), sent each period by a Slate job. Simple model, but card clients would have to
   pay each invoice by hand, which is what Dan wants to avoid.

## The design

**The agreed plan** lives on the payer's `billing_accounts` row. The existing special-price columns (`custom_price_id`,
`custom_plan`, `custom_interval`, `custom_amount`) hold it. New columns: `collection` ('card' | 'invoice'),
`days_until_due`, `first_payment_at`, `free_plan` (features with no charge). Nothing is renamed or removed.

**Admin → Billing, per client** (picked by site, billed to its payer as now):
- Features, price (£0 means free), monthly or yearly, card or invoice (with days to pay), first payment: today or a date.
- Save:
  - No plan yet, card: stores the agreed plan and emails the client "Set up your payments" (button to their Billing
    page). The site carries on as it is (free, or on its trial) until they do; their trial end becomes the first payment
    date if Dan picked one.
  - No plan yet, invoice: creates the Stripe subscription straight away (`send_invoice`, first invoice on the first
    payment date) and tells the client by email.
  - Free: no Stripe subscription; the features apply at once.
  - A plan already running: the new price and features apply from the next payment, or straight away with the
    difference charged (Dan picks). Card ↔ invoice switches on the live subscription; card needs a saved card.
- End plan: now, or at the end of the paid period. Asks first and says when the site goes offline.
- Shows cancellations with their reasons, and one-off invoices as now.

**Client Billing page**: the plan name, price and period, how they pay, next payment or the end date, card (change it
through Stripe's portal, which no longer offers plan changes or cancelling), billing details, invoices. Before a plan:
"Slate will set up your plan with you" or, when one is waiting, "Set up your payments" (Stripe Checkout with Dan's price
and first payment date). Cancel: reason (too expensive, not using it enough, moving to another provider, closing or
pausing the business, missing something I need, something else), a comment, "Is there anything that would have kept
you?", then the end date. Undo with "Keep my plan" until then.

**Free plans** have no period, so cancelling one ends it 14 days later (said on screen), which leaves time to undo.

**Trial reminders** only go to clients whose plan is waiting for their card ("Set up your payments before …"). Admin →
Billing lists trials ending in the next 7 days with no plan set, so Dan can act.

## Left to the builder

Layout and wording of the screens (brand rules apply), email wording, the Stripe calls in detail, tests.
