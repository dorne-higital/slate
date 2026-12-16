# Exact view counts for slatecms.co.uk

**Why:** Admin → Marketing showed views and visits from Cloudflare Web Analytics, which samples older data (around 1 in 10 after 7 days), so small numbers came out as 10, 20, 30. Dan wants exact counts he can trust while traffic is low.

**Scope:** slatecms.co.uk only. Client sites keep Cloudflare stats for now; the parts are built so they could switch later.

## Approaches

- **Own table in Postgres, one row per page view (chosen).** Exact for any period, easy to break down by page, referrer, country, device. Marketing traffic is small, so one insert per view is cheap.
- Cloudflare Workers Analytics Engine: built for this, but it samples too at volume and keeps 3 months only. Rejected: the point is exact numbers.
- Daily counters (one row per day and page): smallest, but loses the referrer/country/device breakdowns. Rejected.

## Design

- **Counting:** `plugins/slate-analytics.client.ts` sends a cookie-free beacon (`navigator.sendBeacon`) to `POST /api/public/view` on every page shown on slatecms.co.uk. Same exclusions as today: not the CMS, admin, account or invite pages, never a browser marked `slate-no-track` (platform admins).
- **A visit** is the first page in a browser tab (sessionStorage flag), like Cloudflare's definition. The referrer is sent only with that first page, and only when it's another site.
- **Stored per view** (`marketing_views`): time, path, referrer hostname, country (Cloudflare's `cf-ipcountry`), device, browser, OS, visit yes/no. No IP address, no full user agent, nothing that identifies a person.
- **Robots:** only browsers that run the page send the beacon; known bot user agents are dropped on the server too.
- **Admin → Marketing:** views, visits, daily chart, top pages, referrers, countries, devices, browsers and systems come from the table, exact for 7, 30 or 90 days. Page speed stays from Cloudflare. Until the table has any rows, the page falls back to Cloudflare's numbers, labelled as such.
- **History:** counting starts on go-live; the page says since when.
- **Retention:** rows older than 13 months are deleted (whenever the Marketing page loads).
- **Safe before the migration runs on live:** a missing table makes the beacon do nothing and the page fall back to Cloudflare.
