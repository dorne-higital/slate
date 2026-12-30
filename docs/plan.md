# Slate build plan

Working order for the rebuild. Each item: build → test locally → deploy → test live → commit, then tick it off here.
Items marked **needs Dan** are blocked on something only the account owner can do (cards, accounts, keys).

Designs: https://claude.ai/artifact/6iSQ4irmSJSQ9vXm2ap5fG

## Done

- [x] Foundation: Nuxt 4 on Cloudflare Workers, Neon + Drizzle, Better Auth (database moved to Cloudflare D1, 31 Dec 2026)
- [x] Sign-up with starting layouts, CMS overview, pages list
- [x] Eight starting templates (trades, food and drink, shops, hair and beauty, health, professional services, studios, clubs and charities) in `shared/utils/siteTemplates.ts`: page words, services, steps, FAQs, prices, form questions, a sample food menu, and six Pexels photos each (`shared/utils/starterPhotos.ts`, free to use, no credit needed). Photos live in media storage at `starter/{template}/{name}.jpg` (`scripts/starter-photos.ts [--prod]`) and are copied into each new site's media, where the owner can delete them; the health check flags any still on pages
- [x] Page editor: 7 block types, autosave drafts, undo, publish, new pages
- [x] Theme (colours, fonts, corners, palettes) and menus (header, footer, small print)
- [x] Marketing home page
- [x] slatecms.co.uk on Cloudflare, client sites on {slug}.slatecms.co.uk
- [x] Custom domains (Cloudflare for SaaS), redirects to main domain
- [x] Platform admin: All sites page
- [x] Forms and inbox: form editor, Form block, spam protection (hidden field, timing, rate limit),
  inbox with read/done/notes, CSV export, unread badge, replies on the overview
- [x] Search and sharing: per-page search title/description/share image/hide, site defaults,
  Google preview, canonical + Open Graph tags, sitemap.xml and robots.txt per site
- [x] Blog: posts with drafts, publish, scheduling, categories, cover image, summary, address;
  public blog index, category filter, post pages, RSS, Latest posts block, Blog in auto header
- [x] Settings and people: site name, reply email, invite links with roles, change role, remove,
  leave, last-owner protection, take offline (holding page), delete with 30-day restore by platform admin
- [x] Integrations: Google Analytics, Plausible, Meta Pixel, Calendly (+ Booking block), cookie consent
  banner for GA/Meta, cross-site request protection on the CMS API. Mailchimp, Kit, Stripe: coming soon
- [x] Media library (R2): upload by button or drag and drop (done: blocks in editor incl. from library, pages list; browser check of the drag still to do), file type checked from the bytes (no SVG/HTML),
  10 MB limit, alt text, search, delete; Choose image in block fields and post covers. Drag-and-drop upload checked in the browser (25 Nov)
- [x] (Replaced by client agreements, 29 Dec 2026.) Billing (Stripe, test mode): Starter £15 / Business £29 / Studio £49 a month (were £9/£19/£39 until 25 Nov 2026), yearly = 2 months free.
  Since 26 Nov 2026 every plan has a blog and no Slate branding; Starter 20 pages, 3 forms, 2 people, 5 GB, Calendly; Business 100 pages, 20 forms, 5 people, 25 GB; Studio the same with 5 sites, 10 people, 50 GB.
  14-day trial with Business features, no card. Billed per person (Studio covers up to 10 sites).
  Checkout, customer portal, signed webhook, invoices; plan limits on pages, forms, blog, people,
  integrations and sites; sites pause publicly when a trial ends unpaid. New site / Your sites page.
  Prices live in shared/utils/plans.ts; `yarn stripe:setup` syncs Stripe.
  **To take real money:** live secret key, run `yarn stripe:setup --webhook https://slatecms.co.uk/api/stripe/webhook`
  with it, update the Worker secrets. Not VAT registered yet (24 Nov 2026): no VAT charged or shown.
- [x] Domain buying (name.com): search the name across .co.uk .uk .org.uk .com .org .net at flat yearly
  prices (shared/utils/domainPrices.ts, only offered if renewal cost + margin fits); pay yearly via Stripe;
  registered in the customer's name, ANAME/CNAME to Slate, connected with HTTPS. Simulated (nothing bought)
  while Stripe is in test mode. Cancelling the domain subscription turns auto-renew off.
  Admin → Domains: failed orders first, Try again (skips registering if name.com already has it), Mark as done.
  Bought domains get their own Cloudflare zone (needs NUXT_CLOUDFLARE_DOMAINS_TOKEN): www → Slate, bare domain 301 → https://www.
  Admin → Domains › Move DNS to Cloudflare for ones bought before. Later: remove the zone when a domain lapses or moves away.
  Owners get a transfer code from Domains (domain unlocked, admins emailed); .uk names go by IPS tag through Support.
- [x] Email (Resend, slatecms.co.uk verified, DKIM/SPF/DMARC): form replies to the reply email or owner
  (reply-to = visitor), invites by email, password reset, trial ending reminder (daily 09:00 UTC),
  failed domain orders to platform admins. Locally emails are logged, not sent.

## Next, in order

## Housekeeping (as I go)

- [x] Separate Neon branch for local development (`dev`); `yarn db:migrate:prod` for live
- [x] Drag to reorder: blocks, pages, menu links, form questions, block items (reviews, steps…), projects. Arrows stay for keyboards
- [x] Old Vercel DNS records removed (proxied AAAA 100:: placeholders for the Worker)
- [x] Daily job (03:00 UTC): purge sites deleted more than 30 days ago, their Cloudflare hostnames, old invites
- [x] Site export: Settings › Download everything (zip: site.json, pages/posts as text, replies CSV, media)

## Feedback round 1 (Dan, 24 Nov 2026)

Quick wins first, then the bigger customisation work.

1. [x] Rename "Search & sharing" to SEO
2. [x] Pages: New page button on the Pages screen; child pages nested under their parent, collapsed by default with an arrow
3. [x] Editor: block library grouped into collapsible sections, names only, (i) for the description
4. [x] Overview: stats (pages, posts, forms/replies, images, people) with recently edited below
5. [x] All sites (platform admin): dashboard (sites, plans, trials, revenue, domains, sign-ups) with the site list underneath
6. [x] Billing: platform admins can preview the customer view of the page
7. [x] Domain at sign-up: optional "find a domain" step
8. [x] People: own sidebar item (move out of Settings)
9. [x] Settings: social links, shown as icons in the footer and usable in menus
10. [x] Theme: logo, favicon, extra brand colours, heading sizes, nav size, text transforms, light/dark
11. [x] Layout section: header style (regular, centred, mega menu), header/footer colours, link to Menus
12. [x] Blocks: a gallery of every block to try out with sample content
13. [x] Integrations (25 Nov): new page with tabs; webhook, Slack, Discord, Mailchimp, Brevo, WhatsApp, Search Console/Bing, IndexNow, Smart App Banner, iOS/Android app links, Map block, built-in visitor stats (exact counts by Slate since 17 Dec, `site_views`; Cloudflare Web Analytics before that), email forwarding for Slate domains. Still to come: Kit, Stripe deposits
14. [x] Support: tickets from each site (Support page in the CMS), listed in the platform dashboard; platform admins reply, both sides emailed

## Portfolio push (for danhorne.co.uk, 24 Nov 2026)

Dan chose: refresh the design, projects as their own content type.

1. [x] Section options on every block: background (page, soft, dark, main colour, accent), spacing, fade-in on scroll, link name (anchor)
2. [x] Upgraded blocks: hero (label, two buttons, side picture, centred, coloured band), image and text (side, card/tilted/round picture, tick list, button), reviews (role, photo, one-big-quote layout), call to action (band, card, plain), services (columns, icons), labels above headings everywhere
3. [x] New blocks: projects, gallery with lightbox, before and after, details list, numbers, steps, logos and tools, timeline, team, big statement, scrolling band, video, big image, contact details
4. [x] Projects: own CMS screen (details, cover, category, buttons, order), pages at /work/…, case-study header, edited in the page editor
5. [x] More fonts: Baloo 2, Quicksand, Space Grotesk, Outfit, Plus Jakarta Sans, Instrument Serif
6. [x] Multi-step forms (step breaks in the form editor; Next/Back with per-step checks)
7. [x] Rebuild danhorne.co.uk in Slate with a refreshed design (danhorne.slatecms.co.uk, 24 Nov)
8. [x] danhorne.co.uk points at it (own Cloudflare zone, 25 Nov)
9. [x] Theme: any Google Font for headings and paragraphs
10. [x] Delete a page from the editor

## Billing extras (asked 24 Nov; page packs and extra sites replaced by client agreements, 29 Dec 2026)

1. [x] Special price per client (fixed price instead of list price), from Admin → Billing
2. [x] Custom invoices from Admin → Billing (Stripe invoice, emailed pay link, shown in client Billing)
3. [x] Past invoices on the Billing page (already there: plans, domains, custom)
4. [x] Discount codes made from Admin → Billing

## Showcase demos (23 Dec 2026)

Three made-up businesses on slatecms.co.uk's front page (spec: docs/superpowers/specs/2026-12-23-showcase-demos-design.md).

1. [x] Platform setting `showcase` lists the demo sites (PUT /api/admin/showcase); cards under the enquiry, cached
2. [x] Demo sites show a "Demo site made with Slate" card with Make it yours (to /?demo=slug) and are noindex
3. [x] The enquiry keeps the demo they liked (checked against the list); Applications shows "Liked: … demo"
4. [x] Create account and site from such an application: the demo's theme (not its logo), block layouts and section options, the client's own pages and words
5. [x] Demos built with tea-break/demos (sites4.mts: Hearth & Crumb, Oakline Kitchens & Bathrooms, Fern & Fold), cards pictured by showcase.mts
6. [x] Live (23 Dec): demos built and the cards switched on. A list change takes up to 10 minutes to reach every server
7. [x] A fourth, bigger demo (Larchmere Physio & Pilates, tea-break/demos/sites5.mts): mega menu with picture cards, nested treatment pages, team, prices, class times and a blog. Entries can be `wide: true`: a full-width card labelled "A bigger build"
8. [x] Live (23 Dec): larchmere-physio built and its wide card switched on

## Admin-led billing (22 Dec 2026)

Clients no longer pick plans: Slate sets each one in Admin → Billing (spec: docs/superpowers/specs/2026-12-22-admin-led-billing-design.md).

1. [x] Per client: features (Starter/Business/Studio), their own price or free, monthly or yearly, card or invoice (days to pay), first payment date
2. [x] Card: client adds their card from Billing (Stripe Checkout at Slate's price). Invoice: send_invoice subscription, first invoice sent at once
3. [x] Change a running plan from the next payment or straight away; end it now or at the period end; keep it
4. [x] Client cancels from Billing with a reason, a comment and what would have kept them; ends at period end (free: 14 days); Keep my plan undoes it; admins emailed
5. [x] Admin → Billing "Needs you": trials ending this week with no plan, cancellations with reasons
6. [x] Plan grid, founding offer and discount codes gone from client Billing and Admin (discount routes kept)
7. [ ] Live: migration 0041, `yarn stripe:setup` with the live key (portal: no plan change or cancel), Stripe emails for finalised invoices and receipts switched on

## Reliability (24 Nov 2026)

1. [x] Error log: Admin → Errors, grouped, emailed to admins once an hour per kind, kept 30 days
2. [x] Backups twice a week to R2 (newest 8 kept), Admin → Backups, restore script (tested round trip)
3. [x] Automated tests: yarn test (unit), yarn test:api (end to end against the dev server)

## Launch (24 Nov 2026)

1. [x] Stripe live (restricted key), live products, portal, webhook; Stripe receipts and billing emails on.
   30 Nov 2026: the live site had been left on the test key; switched to the live key and a fresh live webhook (Worker secrets NUXT_STRIPE_SECRET_KEY, NUXT_STRIPE_WEBHOOK_SECRET). Admin → Dashboard says which mode is on.
2. [x] Discount codes WELCOME20, FRIENDS, LAUNCH25 (Dan to switch off the 13 pre-Slate codes)
3. [x] Privacy policy (/privacy) and terms (/terms), linked from the footer and sign-up. ICO number in shared/utils/legal.ts
4. [x] Browser errors in Admin → Errors (status "Browser"), capped and de-duplicated
5. [x] Slate favicon (.ico, SVG, PNGs); danhorne. logo (light and dark) in Media and Theme
6. [x] name.com: card saved, $30 credit (25 Nov). Domain orders are paid from this balance; customers pay Slate via Stripe
7. [x] Real purchase done (dobiedash.co.uk, 25 Nov). ICO registration ZC311643 on /privacy

## Support and attention (24 Nov 2026)

1. [x] Ticket types (broken, new block, help, billing, domain) with icon cards and type-specific questions; P1/P2/P3 for bugs
2. [x] Helpdesk: colour-coded tags, type filters with counts, open bugs by severity first, re-file type/severity
3. [x] Needs your attention: urgent bugs, errors in 24h, stale backups, overdue invoices, trials ending in 3 days (with links)

## Coming soon (25 Nov 2026)

1. [x] Home page shows "coming soon" with a register-interest form while `NUXT_PUBLIC_COMING_SOON` is "true" (wrangler.jsonc). Platform admins see the full page at /?full=1
2. [x] Interest list in Admin → Dashboard (CSV, remove), email to admins for each new one, in the privacy policy
3. [ ] To launch: set NUXT_PUBLIC_COMING_SOON to "false" in wrangler.jsonc and deploy; email the list (LAUNCH25 was promised as "a launch discount")

## Showcase blocks (asked 25 Nov; generic brochure blocks for an app, product, service or place)

Designs: https://claude.ai/artifact/2Azs3ZCJCw33uLwPwrd5CD. Every picture can sit in a phone, browser or photo frame;
every button row can be regular buttons or app store badges (links set once in Settings), optional QR on computers.

1. [x] Showcase hero: split, centred or coloured band; label, heading, text, buttons, optional rating
2. [x] Button row styles shared by every block (regular, store badges, QR, on a coloured background)
3. [x] Picture carousel: framed pictures with captions, arrows, swipe on phones
4. [x] Feature rows (picture and text, alternating) and feature grid (icons)
5. [ ] Proof: big numbers plus review quotes
6. [x] Closing call to action band
7. [x] Settings: app store links (iOS, Android) entered once; /get-app on each site sends phones to the right store (the QR code's target)
8. [ ] Official Apple/Google badge artwork (needs the files from Apple and Google; drawn badges for now)

## 25 Nov 2026

1. [x] Settings: one row per section; Pages: projects under Work; Forms: Unread/Read/Done
2. [x] System pages: locked, editable Page not found (404)
3. [x] Tables: sorting, search, filters and pages everywhere (useDataTable, SortTh, TablePager); Home always first
4. [x] SEO: choose share images from Media; share previews get the full image address
5. [x] Local development: client sites stay local; local data refreshed from live on request
6. [ ] Check visitor stats appear on Overview and email forwarding works on a Slate domain
7. [x] System pages: editable Offline page (503) shown on every address while offline; form inbox search/sort/pages
8. [x] Redirects (SEO page): one or a pasted list, used only when no page is at the address, hit counts; 301s for pages and blog posts
9. [x] Page history: every publish kept (last 30), restore as draft from the editor's History button
10. [x] Site health on Overview: score plus fixes (broken links, unpublished changes, descriptions, share images, privacy policy, waiting replies, big images, alt text, domain, icon, Search Console)
11. [ ] Later, no extra cost: monthly "how your site did" email; image resizing at upload
12. [x] Marketing site (behind coming soon): home, 6 feature pages, 5 "who it's for" pages, pricing, 3 comparisons, guides (from the "Slate guides" site's blog), about, contact (into that site's inbox), legal. Mega menus, full-screen phone menu, share images, structured data, sitemap, IndexNow. Design: docs/superpowers/specs/2026-11-26-marketing-site-design.md
13. [x] Demo videos: `yarn dev:test`, then `node --env-file=.env scripts/demo-site.mjs` and `yarn demos:record` (re-run when the CMS changes). Share images: `yarn og:images`
14a. [x] Help centre at /help: 45 how-to articles (content/help/*.md, bundled by scripts/help-index.mjs before every build) with screenshots (`yarn demos:record --shots`). Linked from the CMS sidebar, a "Help with this page" link on every CMS screen, /guides and the footer. Open before launch. Design: docs/superpowers/specs/2026-11-26-help-centre-design.md
14. [x] Launched 26 Nov 2026 (coming soon off); sitemap submitted in Search Console. Dropped by Dan: the waiting-list launch email, and Bing for now. Still to do: live page-speed check once there's traffic.
    Original launch list: set NUXT_PUBLIC_COMING_SOON to "false" in wrangler.jsonc and deploy; submit https://slatecms.co.uk/sitemap.xml in Search Console; email the waiting list with LAUNCH25; check page speed on the live site

## Portfolio and menus (asked 1 Dec 2026)

1. [x] Portfolio: star pictures and put them in categories in Media (one at a time, or "Choose several"); rename or remove a category everywhere. Portfolio block shows favourites, one category (optionally only its favourites) or every category with filters; masonry or even grid, lightbox, captions from the description. Updates by itself as pictures are starred or categorised.
2. [x] Food & drink (Business and Studio): menus with sections and items (description, up to 4 prices with sizes, the 14 UK allergens, V/VG/GF/DF, picture, sold out, hidden), copy, reorder, autosave. "Food and drink menu" block: one menu or all with tabs, one or two columns, allergen key. In the site export.
3. [x] Sections in the menu: Blog, Projects, Forms and Food & drink can be hidden per site (sidebar and block library). Ticked from the business type when Dan creates a site from an application; the owner shows them again in Settings. Sites made from a layout hide Food & drink unless it's the shop layout.
4. [x] A starter menu and Menu page for cafés, pubs and restaurants (the food template, Dec 2026). The feature page is /features and /websites-for/restaurants-and-pubs.
5. [ ] Shop: next, starting with a Stripe "Buy button" block, then a full shop on its own plan if customers ask.

## Pet care (asked 16 Dec 2026)

1. [x] Pet care starting layout (dog walkers, sitters, boarders, groomers): trust tags under the hero (fully insured, DBS checked, pet first aid trained, licensed by the council: check with the client), services, about, photos of pets in their care, meet and greet steps, reviews, questions (insurance, licence, meet and greet, areas, reactive dogs), enquiry banner. Pages: Services, Prices, About, Enquire. The enquiry form asks what they need, the pet's name, breed and age, and the dates. "Dog groomer or walker" and "Pet sitter or boarding" use it. Starting photos need `scripts/starter-photos.ts --prod` once, or new pet sites start without photos.
2. [x] Date questions on forms: visitors pick from a calendar, from today onwards. "Ask for an end date too" adds an optional To date for stays; the reply reads like "Sun 20 Dec 2026 to Sun 27 Dec 2026 (7 nights)". Forms with a date question show as a normal form, not a chat.

## Winning trades clients (asked 16 Dec 2026)

1. [x] Trades starting layout, stronger: trust tags under the hero (fully insured, free written quotes, work guaranteed, local and recommended: check with the client), services, about, before and after (their own photos), recent work, how it works, reviews, questions, quote button. The quote form also asks for the job's postcode. Our work page leads with before and after.
2. [ ] Google reviews on a site. Held: costs. Reviews are on Google's top Places tier (Enterprise + Atmosphere), need a Google Cloud account with a card, return at most 5 reviews, and Google's terms limit storing them. Revisit when there are paying trades clients: one call a day per site, shown with Google's attribution, the owner pastes their Google Maps link.
3. [ ] Checkatrade reviews. No public feed. Members get a "Review Score Widget" (embed code from the Checkatrade Trade App, Reviews → Widgets). Option: an embed block that accepts only Checkatrade's widget code (no other scripts). Needs a real member's code to build against.
4. [ ] Quick quote: a customisable "instant quote" block for client sites (the owner sets the questions, options and prices, e.g. rooms × price per room, materials, extras; the visitor gets a price range and sends it as an enquiry). Later, a quote builder in the CMS so clients can write and send itemised quotes to their own customers (accept online, turn into a Stripe invoice).
5. [x] Fresha and Treatwell booking for salons (Integrations › Bookings, then the Booking block). Fresha refuses to show inside other sites, so it's a Book now button that opens in a new tab; a Treatwell widget link (widget.treatwell.co.uk) shows in the page, a Treatwell salon page is a button. The button text can be changed. A Book now button in the header is a header menu link marked as a button. Not yet tried with a real Treatwell widget link: check the first time a client has one.

## Handing over sites Slate built (asked 16 Dec 2026)
1. [x] Admin → Sites: Hand over (sites you built that run free): the business gets an account (or their existing one), becomes owner and payer on the 14-day trial, and new people get the welcome login link (recorded in Applications). Optional: take off the "website preview" strip and let Google index every page. The admin stays on as an admin.
2. [x] Admin → Sites: Delete (type the name; restorable for 30 days) and an icon Open button.

## Reviews of Slate from clients (asked 17 Dec 2026)

Done. Clients leave one review each from **Review Slate** (`/review`, linked from Your account and from a card on the
site Overview once they've owned a site for 14 days; "Not now" hides the card in that browser). It shows their review
with Edit afterwards, so it can't be sent twice. Stars, words, how they're named, which site (with an optional link),
and a required permission tick. **Admin → Reviews** lists them with Copy, Mark as used and Hide; a review edited after
it was used is flagged with the wording that was used. Dan copies them onto danhorne himself; an automatic feed can
come with an expanded reviews page on slatecms.co.uk. Design: `docs/superpowers/specs/2026-12-17-slate-reviews-design.md`.
Table `slate_reviews` (migration 0038).
A review a client gave elsewhere (message, Facebook, Google) can be added from Admin → Reviews › Add one they gave you: it's saved as
the site owner's own review (on their Review Slate page to edit; they aren't asked again).

## Events (asked 29 Dec 2026)

- [x] Events section in the CMS (hidden per site like Projects; shown to start for clubs, schools, churches, charities, classes, pubs, weddings and events). One-off events (one or more dates) or weekly repeating ones (days, several times a day, start and end dates, days off). Category, place, price, who it's for, picture, featured, places on each date
- [x] Each event is a page at /events/{slug} (kind `event`, details in `pages.event`), edited in the page editor, with an event header from its details. New ones start with an About block and a "Register your interest" form (the site's "Event enquiry" form, made the first time)
- [x] The form on an event page asks which date and how many places; full dates can't be picked. Replies carry Event, Date and Places, and hold their places (`form_replies.event_*`, migration 0042) until deleted or given back from the reply in Forms. Finished events stay up and say so
- [x] Five blocks: Upcoming events, Event cards, Featured event, Events calendar, Weekly timetable. Links pick the date on the event page's form. Empty sites see "No events right now. Check back soon."
- [ ] Later: taking payment for places (Stripe Connect), waiting lists, a page at /events made automatically
- Done 29 Dec: places are held, confirmed or given back; a People list per event (Confirm, Give back, Email everyone in Bcc, Copy emails); the Event header block (four styles, section background, which details show).
- Done 29 Dec: **Emails** in the CMS (Design › Emails, `shared/utils/siteEmails.ts`, `sites.emails`). Customer emails for events (request received, place confirmed, place given back, the last off to start with), each switchable with its own subject, heading, message, details table and button; one look for all of them (Card, Banner, Centred or Plain layout, the theme's colours or any other, page behind, button style, logo, footer), a live preview from the same renderer as the sent email, and Send me a test. The new form reply email and where it's sent moved here from Settings.

## Client agreements (29 Dec 2026)

Spec: docs/superpowers/specs/2026-12-29-client-agreements-design.md. Plan: docs/superpowers/plans/2026-12-29-client-agreements.md.

1. [x] No tiers: what a client gets (pages, forms, people, storage, websites, blog, food menus, integrations) is stored per payer (`billing_accounts.included`), with defaults for new clients and trials (Admin › Clients › Defaults)
2. [x] Admin › Clients: every site with price, status, page use and what's included; a page per client for the price, what's included (with use and Copy from another client), notes, invoices, end or keep. Admin › Billing redirects there
3. [x] Agreed prices on one Stripe product (`slate_website`); old page-pack and extra-site lines go when a price is saved. Invoices read "Website, monthly"
4. [x] Client Billing page: price, what's included with use, "Need more? Ask us". A platform admin sees a client's page exactly as they do, with the buttons doing nothing
5. [x] slatecms.co.uk: the enquiry page, guides, help, privacy and terms only; old marketing addresses go home (301). Terms section 4 rewritten
6. [ ] Rollout: `db:migrate:prod` (0045), live backfill (`yarn backfill:included --prod`, dry run first), push, fold any listed subscriptions into one price, live `yarn stripe:setup`


## Customer accounts (29 Dec 2026)

Spec: docs/superpowers/specs/2026-12-29-customer-accounts-design.md. Plan: docs/superpowers/plans/2026-12-29-customer-accounts.md.

1. [x] Two switches: Slate's (`Included.customerAccounts`, Admin › Clients, off by default) and the site's own (`sites.customers`, Settings › Customer accounts, shown only once Slate's is on). Both on = accounts work (`customerAccountsOn`)
2. [x] Customers sign in with an emailed link (no passwords; 30 minutes, used once, a button press on /account/sign-in), on their site only. Own tables (`customers`, `customer_sessions`, `customer_sign_ins`, migration 0046), host-only `slate_customer` cookie, never edge-cached
3. [x] Your account at /account: bookings (found by `form_replies.email`), cancel up to the site's cut-off (places go back, the site is emailed), details, sign out, delete account. Sign in or their initials in the header; booking forms fill in their details
4. [x] CMS › Customers: totals, list with filters and a spreadsheet download, one customer (bookings, Confirm and Give back, notes, form replies, Sign out everywhere, Remove account). Events › People links to them; Emails shows the sign-in link and booking cancelled emails
5. [ ] Rollout: `db:migrate:prod` (0046, with the `form_replies.email` backfill), push, then switch on per client in Admin › Clients
7. [x] 30 Dec: the emailed link signs them straight in (it works as often as it's opened for its 30 minutes, as email apps open links first); bookings for an event or date the site took away show "Cancelled by {site}"; customers can remove cancelled and past bookings from their account (`form_replies.customer_hidden_at`, migration 0047); a clearer cancel button. Rollout: `db:migrate:prod` (0047), then push
6. [ ] Next: taking payment for places (plan with Dan)

## Admin tidy (30 Dec 2026)

Spec: docs/superpowers/specs/2026-12-30-admin-tidy-design.md.

1. [x] Five menu items: Today, Clients (Sites, Applications), Inbox (Support, Reviews), Marketing, System (Health, Errors, Backups, Domains). Every old address still works
2. [x] Health line on Today and System › Health: deploy (GitHub check runs), payments (Stripe events not delivered this week), database (Neon against the limit; D1 size and cost since the move), email (Resend limits), errors, backups, domains. Runs when the admin is opened and is kept 30 minutes; no new timed jobs
3. [x] Today: the health line, one "Needs you" list and four numbers. Clients › Sites is the one list of sites, with the status, date and size filters and Hand over, Delete, Restore and Delete for good
4. [x] Gone from the dashboard: Plans, the repeated numbers and the sign-ups chart (Marketing has it). Registered interest moved to Marketing, shown only while it's in use


## Database on Cloudflare D1 (30 Dec 2026)

Spec: docs/superpowers/specs/2026-12-30-d1-move-design.md. Plan: docs/superpowers/plans/2026-12-30-d1-move.md. Branch `d1-move`.

1. [x] Schema as SQLite (same table and column names), first D1 migration, D1 driver with read retries, local SQLite file with D1's limits
2. [x] Every hand-written query rewritten for SQLite; long lists and multi-row inserts split under D1's 100-value limit; Better Auth on sqlite
3. [x] API and unit tests on the local file
4. [x] Scripts (`scripts/db.mjs`, `--prod` for live), backups and restore (both formats), `yarn db:pull`; Admin's database card and health dot from D1
5. [x] The move (30 Dec 2026): create D1 `slate` (EU), add the binding, migrate, copy live Neon in and compare counts, merge and push, copy again to catch up, check the live site
6. [ ] Two weeks later: cancel Neon; take the Neon secrets out of the Worker and `.env`
