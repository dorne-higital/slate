# Showcase demos on slatecms.co.uk: design

Asked 23 Dec 2026. Dan picked option A and the card placement.

## Why

slatecms.co.uk is enquiry-led. Visitors only have words to go on. Three demo sites, each with a clearly different design, show what Slate builds. A visitor who likes one presses **Make it yours**, and their site starts from that demo's design.

## What people see

- **slatecms.co.uk front page:** below the "Tell us about your project" section, a full-width row of three cards, side by side (stacked on phones). Each card has a picture of the demo's home page, the business name, what kind of business it is, one line about the design, and **View the demo**, which opens it in a new tab.
- **On every page of a demo site:**
  - a slim strip at the top: "Demo site made with Slate";
  - a **Make it yours** button fixed in the bottom corner. It goes to `slatecms.co.uk/?demo=<slug>`.
- **On the front page with `?demo=`:** a note above the enquiry chat, "You liked the {name} demo. We'll start your site from its design", with a way to remove it. The enquiry sends the demo along with the answers.
- **Admin → Applications:** the application shows "Liked: {name} demo".
- **Creating the account and site from that application (option A):** the new site keeps their own pages and words (as now), but takes the demo's look:
  - **Theme:** the demo's whole theme (colours, fonts, header, footer, buttons, label style). Their logo stays theirs; the demo's logo and favicon are not copied.
  - **Blocks:** each of their blocks takes the layout choices (select fields) and section options (background, spacing, fade-in) from the same kind of block on the demo, using the home page first, then other pages.
  - **Pictures:** where their block has no picture but the demo's does, the demo's picture fills it as a placeholder.
  - **Their palette from the form:** ignored, because the demo's look wins.

## Demo sites

- **Three made-up businesses,** not real ones: a café, a trades business and a salon or studio.
- **Built with the outreach demo script,** each with its own design entry so the three never look alike. Stock photos only.
- **Kept out of search engines** (noindex).
- **Their forms reach Dan.**
- **Comped:** no bill.

## Rules and constraints

- **The list of demo sites** is the platform setting `showcase`: a list of `{ siteId, kind, blurb, image }`, in display order. No database change.
- **A site is a demo** only if it's on that list.
- **The front page cards and the demo check are cached,** so visitors don't wake the database (Dan pays per compute hour).
- **Never hard-wired to particular sites.** Any site can be put on the list.
- **Copy:** sentence case, no exclamation marks.

## Not doing

- An Admin screen to edit the list. It's set by the build script; this can come later.
- Copying the demo's text or extra pages into the new site (that's option B, which Dan didn't pick).
