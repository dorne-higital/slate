# Closed site: enquiry landing page — design

## Why

slatecms.co.uk is closed (`NUXT_PUBLIC_MAINTENANCE`). Dan wants the address to earn bespoke work in the meantime: one landing page that collects project enquiries he can quote from, and a way for people with accounts to sign in again.

## What visitors see (replaces the "up on the roof" closed page)

- Slate logo top left, **Sign in** button top right (goes to `/login`).
- A landing page hero for bespoke websites, in the voice of the bespoke page ("we design and build your site, host it and make the changes"). No maintenance or "tidy up" wording.
- The enquiry form underneath, shown as a chat (one question at a time, existing `FormChat`), with the usual switch to a normal form.
- A short "how it works" / reassurance strip is optional; keep the page to one screen-and-a-bit.

## The questions (a new "Project enquiry" form on the Slate guides site)

1. Name (required)
2. Email (required)
3. Phone (optional)
4. Business name (optional)
5. What do you need? New website / Redesign / Fixes or changes / Not sure
6. What does your business do? (short text)
7. Roughly how many pages? 1 / 2–5 / 6–10 / More than 10 / Not sure
8. Budget: Less than £100 / £100–250 / £250–500 / £500–750 / £750–1,000 / £1,000+ / Not sure
9. When would you like it? As soon as possible / In the next month / In the next few months / No rush
10. Anything else? (long text, optional)

The form lives in the CMS on the guides site (same place as the Contact form), so Dan can edit questions later. Replies go to that site's form inbox and email Dan, as forms already do. Spam: the form system's existing robot check and spam trap.

## Signing in while closed

- `/login`, `/forgot-password`, `/reset-password` and their auth calls open to everyone (no door needed). Sign-up stays closed.
- Anyone signed in gets the CMS (`/sites/**`, `/account`, `/api/**`) as normal. Marketing pages still send everyone but platform admins back home.
- The door keeps working as before (harmless).

## Approaches

1. **Use the existing form system (chosen).** The page loads the guides site's "Project enquiry" form and submits through the public forms API, which is already open while closed. Questions editable in the CMS, inbox and emails for free.
2. A hard-coded form with its own endpoint and email. Rejected: duplicates the form system and Dan couldn't edit questions.
3. Reopen the marketing contact page. Rejected: Dan wants one landing page, not the whole site.

## Left to the builder

Exact hero copy (brand sheet: plain words, sentence case, no exclamation marks), layout details, how the page finds the form (by name on the marketing site), tests for the gate changes.
