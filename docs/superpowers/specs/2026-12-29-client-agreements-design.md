# Client agreements instead of plan tiers

Asked by Dan, 29 Dec 2026. Builds on admin-led billing (2026-12-22), which stopped clients picking plans but kept Starter, Business and Studio underneath.

## Why

Dan agrees the price and what's included with each client when he sets their site up. Fixed tiers get in the way: he can't give one client 30 pages or switch one feature on without moving them to a different tier, and tier names and list prices still show in places. As platform admin he also can't see a client's real Billing page. He wants one place listing every site in use, what each has, and the controls to change it.

## Goals

- No plan tiers anywhere: no Starter, Business or Studio, no list prices, no tier names in the CMS, emails, invoices or slatecms.co.uk.
- Each client (the person who pays) has one **agreement**: a price (or free), monthly or yearly, card or invoice, and **what's included**, a list of allowances and features set for them alone.
- New clients and trials start from **defaults** Dan sets once.
- **Admin › Clients** replaces Admin › Billing: every site in use, its client, agreement, status and usage, with a page per client to change any of it.
- A platform admin opening a client's Billing in the CMS sees exactly what the client sees, with real card and invoices, and can't press their buttons.
- slatecms.co.uk shows no prices: it's the enquiry landing page, guides and help (plus privacy and terms).

## Non-goals

- Customer accounts for client sites (revisited after this; the canvas has its designs). The feature list is built so it can be added as one more switch.
- Changing how trials, pausing, cancelling, card collection or invoices work. Only what decides limits and prices changes.
- Removing columns: `plan`, `custom_plan`, `extra_page_packs` and the rest stay, unused or kept as a record.

## Anti-goals

- A client losing anything on the day it ships. Every existing client keeps exactly the limits they have now.
- A limit below current use deleting or hiding content. It only stops adding more.
- A client being charged something Dan didn't agree. Changing what's included never changes the price by itself.

## Decisions

- **Where it lives:** what's included is stored per payer on `billing_accounts.included` (jsonb), next to the agreed price, because sites, storage and the price are already per payer. A new `billing_accounts.admin_notes` holds Dan's private notes. Defaults live in `platform_settings` under `defaultIncluded`.
- **What's included** (`Included`, in `shared/utils/included.ts`): `sites`, `pagesPerSite`, `formsPerSite`, `peoplePerSite`, `storageGB`, `blog`, `foodMenus`, `integrations` (`'all'` or `'basic'`). These are exactly what the tiers controlled before. Self-serve add-ons (page packs, extra Studio sites) go: Dan raises the number instead. Customer accounts are added later as one more switch.
- **Status logic stays:** comped (Slate's own sites, admins) gets everything; a trial uses the defaults; a paying or free client uses their own `included`, falling back to the defaults if it's empty.
- **First defaults:** today's Business limits (20 pages, 20 forms, 5 people, 25 GB, blog, food menus, all integrations, 1 site), so trials behave as they do now.
- **Existing clients:** a one-off script copies each account's current tier limits into `included`, adding any page packs they bought and any extra Studio sites. It runs on dev first, then on live with Dan's OK, before the code that reads `included` goes live. Subscriptions with page-pack or extra-site lines in Stripe are listed so Dan can decide on each; nothing is changed in Stripe by the script.
- **Stripe:** agreed prices go on one product, `slate_website` ("Slate website"), not a product per tier. Running subscriptions keep their current price until Dan next saves their agreement. `yarn stripe:setup` stops making tier, page-pack and extra-site prices; the portal stays card and invoice history only.
- **Admin › Clients** (designs: "In Admin: your clients" on https://claude.ai/artifact/U8XRM7beYRzRY4e13w2twZ):
  - List: totals (paying, money in a month, on trial, free, needs you), the Needs you items from today's Admin › Billing, search, filters (all, paying, trial, free, Slate's own), and a row per site: site and address, client, agreed price and how they pay, status, page use with a bar, and what's included.
  - Client page: the agreement (price, how often, card or invoice, days to pay, first payment, when a change applies, email them), one-off invoice, end or keep the plan (all as today), private notes, and **What's included**: each allowance with what they use beside it, each feature as a switch, Copy from another client, Save.
  - Defaults: a small form on the Clients page to set `defaultIncluded`.
  - `/admin/billing` redirects to `/admin/clients`.
- **Client Billing page:** the price and how they pay, then "What's included" as a plain list with use beside the allowances ("30 pages (14 used)"), then "Need more? Ask us", linking to Support. No tier names. The page-pack and extra-site controls go.
- **Platform admin on a client's Billing:** the API returns the payer's view (their summary, card, details and invoices) with `viewingAs: { name }`. The page shows a dark strip, "You're seeing {name}'s Billing page, exactly as they see it", with a link to their client page in Admin; its buttons show "This is their page, so this does nothing for you." The routes that act (checkout, portal, cancel, keep, sync) already need the payer and stay that way. The sample-data preview switch goes, because the real page replaces it.
- **Words:** invoices read "Website, monthly" or "Website, yearly". Plan emails say "£25 a month" and list what's included, never a tier.
- **slatecms.co.uk:** delete the leftover marketing pages and parts (pricing, bespoke, compare, features, websites-for, about, contact, get-started, the plan table, sector and comparison data, the founding offer). Keep the enquiry landing page, guides, help, privacy, terms, log in, password reset, invites, sign-up (it's how invited people make an account) and the welcome page. The guide pages' "from £15 a month" box and the terms' section 4 prices go. Section 4 is rewritten plainly around "the price agreed with you" for Dan to check.

## Left to the builder

- Layout details on the Clients screens beyond the mockups.
- Copy for helper text, in the brand's voice.
- How usage numbers are gathered for the list, as long as the list is one request with no query per row.
