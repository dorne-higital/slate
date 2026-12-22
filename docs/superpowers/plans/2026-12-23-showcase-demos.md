# Showcase demos implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Three demo sites, shown as cards on the slatecms.co.uk front page, with a Make it yours button that starts an enquiry. A site made from that application takes the demo's design.

**Architecture:**
- The list lives in the platform setting `showcase`.
- Cached read helpers serve the front page cards and the public site's demo flag.
- The demo travels with the enquiry as `answers.demo`.
- `createAccountFromApplication` applies the demo's design after making the site.

**Spec:** docs/superpowers/specs/2026-12-23-showcase-demos-design.md

## Global constraints

- 4-space indent, single quotes, no semicolons. Copy in sentence case, no exclamation marks.
- No database change.
- The front page and demo-site reads are cached (`cachedFunction`, about 10 minutes), and cleared when the list is saved.

## Review focus

1. A demo site deleted or taken offline: its card disappears, `?demo=` for it is ignored, and creating from an application that names it still works, just without the design.
2. A forged `?demo=` or `demo` value: ignored unless it's on the list.
3. The demo's overlay header with their pages: keep it only if every one of their pages starts with a photo or banner hero, otherwise use the normal header.
4. The demo's logo and favicon never reach the new site.
5. Phones: the cards stack, and the Make it yours button doesn't cover the cookie or chat buttons.

### Task 1: Showcase list and front page cards
- `shared/utils/showcase.ts`: the `ShowcaseEntry` type and `cleanShowcase(input)`, with unit tests.
- `server/utils/showcase.ts`:
  - `showcaseList()`, cached, which drops deleted and offline sites;
  - `isShowcaseSite(siteId)`;
  - `saveShowcase(list)`, which clears the cache.
- `GET /api/marketing/showcase` returns the cards (name, kind, blurb, image, url).
- `ClosedForMaintenance.vue`: a full-width section with three cards, below the main grid.
- API test: a site on the list shows up, and a deleted one doesn't.

### Task 2: The demo site strip and Make it yours
- The public site payload gains `showcase: boolean`.
- `DemoStrip.vue`: the strip plus the fixed button, linking to `https://{appHost}/?demo={slug}`.
- noindex on demo sites.
- API test: the flag is true only for listed sites.

### Task 3: The demo on the enquiry and the application
- Front page: read `?demo=` and match it against the cards; show the note with a remove button; send `demo` in the body.
- `enquiry.post.ts`: keep `demo` only if it's a listed slug, and store it as `answers.demo` (`Application.demo?: string`).
- Admin Applications shows "Liked: {name} demo".
- API test: a valid demo is kept, and a made-up one is dropped.

### Task 4: Creating a site from the demo's design
- `applyDemoDesign(demoSiteId, siteId)`: theme without the logos or favicon, block select fields and section options, empty pictures, and the overlay header rule.
- Called from `createAccountFromApplication` when `answers.demo` resolves to a site.
- API test: the theme and the hero layout match the demo, the logo isn't copied, and the overlay header is dropped when their home page doesn't start with a photo.

### Task 5: Build the three demos
- tea-break `sites4.mts` (café, trades, studio), each with its own entry in directions.mts.
- Build on dev, take screenshots for the cards, review, then build on live and save the `showcase` list. The live step waits until tasks 1 to 4 are deployed.
