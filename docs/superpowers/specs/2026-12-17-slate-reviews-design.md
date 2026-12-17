# Reviews of Slate from clients (design, 17 Dec 2026)

## Why

Dan wants reviews from the businesses he builds for, to use as social proof: on his own danhorne site for now (he
copies them across himself), and later on an expanded slatecms.co.uk page once there are enough.

## What it does

- **Review Slate** (CMS, `/review`, linked from the account area): stars (1 to 5), what they'd say, how they're named
  (full name and business, first name and business, or business only), which of their sites it's about (optional,
  with "link to my site" so a review can show the work), and a required tick giving Slate permission to show it.
- **One per person.** Once sent, the page shows their review with an Edit button instead of the form, so it can't be
  sent twice. Editing changes the same review.
- **A reminder card** on the Sites dashboard for people who own a site that has been around for 14 days and haven't
  reviewed yet. "Not now" hides it for good in that browser. Platform admins never see it.
- **Admin → Reviews** (platform admins only): every review, newest first, with stars, words, the name as it would show,
  the site link and the date. Copy puts the quote and name on the clipboard. Mark as used remembers the wording
  you used; if they later edit it, the review is flagged "Changed since you used it" with the old wording shown,
  so nothing changes on Dan's sites without him seeing it. Hide tucks one away. New reviews show a badge in the
  admin menu.

## Not doing

- No block or automatic feed onto any site (Dan copies them across; an automatic feed can come with the
  expanded slatecms.co.uk page).
- No rewards for reviews (UK rules on incentivised reviews), and no star average shown anywhere.
- A "Leave one on Google too" button waits until Slate has a Google Business profile link.

## Approaches considered

1. **Chosen:** a `slate_reviews` table, one row per user, managed in Admin. Simple and copy-based.
2. An automatic reviews block fed from approved reviews: dropped for now, as Dan wants to place them himself.
3. Reusing support tickets or applications to hold reviews: mixes unrelated things, and loses "one per person".
