# Admin tidy and health line: design

Agreed with Dan on 30 Dec 2026 ("do it"). A short design: the parts were set out in chat and approved as written.

## Why

The admin has grown to nine menu items, two lists of every site, leftovers from the old plan tiers, and long running-cost
cards. Dan manages Cloudflare, Neon, Stripe and Resend and wants one place that says when one of them needs him (this
morning a failed Cloudflare build went unnoticed until a site looked wrong).

## Goals

- Five menu items: **Today**, **Clients**, **Inbox**, **Marketing**, **System**. Pages that belong together become tabs
  under one item (Clients: Sites, Applications. Inbox: Support, Reviews. System: Health, Errors, Backups, Domains).
- **Today** = the health line, one "Needs you" list, four numbers (paying clients, coming in a month, live sites, form
  replies this week). Nothing else.
- **Clients › Sites** = the one list of sites: the Clients table with the dashboard's status and created filters, and its
  Hand over, Delete, Restore and Delete for good actions. Deleted sites show under Status: Deleted.
- **Health line**: a dot per check (green, amber, red; grey when it couldn't check), each linking to what to look at:
  Deploy (latest Cloudflare Workers Build on main, read from GitHub's check runs), Payments (Stripe events not delivered to
  Slate in 7 days), Database (Neon spend against the limit), Email (Resend quotas), Errors (new kinds in 24 hours), Backups
  (amber past 4 days), Domains (failed orders or domains with a problem).
- **System › Health** shows the same checks in full with "Check again", then the running costs and the hello@ forwarding.

## Non-goals

- No new timed jobs, no new tables. Health checks run when the admin is opened and are kept 30 minutes per server.
- No change to what the admin APIs answer, apart from the new health route.
- Old addresses keep working: pages stay where they are and are grouped by the menu, so nothing needs redirecting.

## Cut

The Plans box, "On free trial", Monthly revenue (Clients' "Coming in a month" replaces it), People, Custom domains and
Activity tiles, the sign-ups chart and newest sign-ups (Marketing already has both), and Registered interest (shown on
Marketing only while the coming-soon page is on or someone is on the list). Errors, backups and domain problems leave
"Needs you" because the health line carries them.

## Approaches

1. **Group existing pages under five menu items with tabs (chosen).** Every address stays, the header works out the
   section from the address, and the tabs come with the header, so pages barely change. Cheapest, nothing to redirect.
2. Move pages to new nested addresses (/admin/system/errors…) with redirects. Tidier addresses, more churn, no gain for Dan.
3. One long page per section. Fewer pages but longer ones: the opposite of what was asked.

## Calls left to the builder (mine)

- GitHub is read without a token, with an optional `NUXT_GITHUB_TOKEN` if it starts refusing (shared Cloudflare addresses
  can hit GitHub's anonymous limit). The repo name is config (`githubRepo`).
- The running-cost cards keep their numbers; their longer explanations fold into "How this is worked out".
