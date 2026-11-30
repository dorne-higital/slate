# Applications instead of open sign-up: design

30 Nov 2026. From Dan in chat ("dive in").

## Intent

Stop anyone signing up. Businesses apply through a short multi-step form; Dan vets them, builds the site, creates their login
and sends them a link. Keeps spam out and lets Dan choose clients. For now, not forever.

## Shape

- **/get-started** (public, 4 steps): 1 About you (name, email, phone optional) · 2 Your business (business name, trade, town,
  current website optional, what you do) · 3 Your site (pages wanted, domain: have one / want one / not sure, plan interest,
  anything else) · 4 Check and send (summary, privacy note, Turnstile). Honeypot, Turnstile, email check, same-email repeats
  update the open application. Saves a draft in the browser. Where they came from (attribution) is saved too.
- **/signup** closes to the public: only private sign-up links and team invitations still work. Everything that said
  "Start free trial" now says "Get started" and goes to /get-started.
- **Admin → Applications**: list (new / approved / invited / declined) with every answer. Actions:
  - *Create account and site*: account with no usable password, email marked confirmed (no emails sent), site named after
    the business using the trade's starter layout, billed to them. Dan then builds it (platform admins can open any site).
  - *Send login link*: a one-use link valid 7 days, emailed to them ("your site is ready, set your password"), also shown
    to Dan to send another way. Their 14-day trial starts now.
  - *Decline* with a private note. No email: Dan replies personally if he wants.
- **/welcome?token=…**: shows who it's for, they choose a password, are signed in and land on their site.

## Billing (Dan's call delegated)

The plan trial starts when the login link is sent; clients choose a plan in Billing as before. A build fee, if any, is a
custom invoice from Admin → Billing (exists).

## Non-goals

Automatic approval, decline emails, client-uploaded logos/photos in the form (Dan gets those by email), payment in the form.
