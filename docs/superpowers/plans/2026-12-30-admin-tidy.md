# Admin tidy and health line: plan

**Spec:** docs/superpowers/specs/2026-12-30-admin-tidy-design.md. Built inline on branch `admin-tidy`.

## Global constraints

- 4-space indent, single quotes, no semicolons, no trailing commas. Exported arrays last in a file, with a doc comment.
- Copy: sentence case, plain words, no exclamation marks, errors say what to do next.
- Platform admins only: every new route calls `requireUser` + `requirePlatformAdmin`.
- No new timed jobs or tables; health answers kept 30 minutes in memory, `?fresh=1` to skip.

## Review focus

1. GitHub refusing anonymous calls (403/429): Deploy shows grey "Couldn't check", never red.
2. A service not set up on this server (no Stripe, Neon or Resend key): its dot is grey with what to set, the rest still answer.
3. A deleted site in the merged list: only under Status: Deleted, with Restore and Delete for good.
4. Section for /admin/clients/{siteId} is Clients; /admin/billing still redirects.
5. Phones: tabs scroll sideways rather than wrapping into a block.

## Tasks

1. **Health rules (shared/utils/adminHealth.ts), test first** (tests/unit/adminHealth.test.ts): `deployCheck(runs)`,
   `paymentsCheck(count | null)`, `databaseCheck(usage, budget)`, `emailCheck(resend)`, `errorsCheck(kinds)`,
   `backupsCheck(lastIso, now)`, `domainsCheck(failedOrders, badDomains)`, `worstLevel(checks)`. Each returns
   `HealthCheck { key, label, level: 'ok' | 'warn' | 'bad' | 'unknown', text, link }`.
2. **Sections (app/utils/adminSections.ts), test first** (tests/unit/adminSections.test.ts): `ADMIN_SECTIONS` and
   `adminSectionFor(path)`.
3. **Health route** `server/api/admin/health.get.ts` + `server/utils/adminHealth.ts` (GitHub, Stripe, the existing Neon and
   Resend helpers, two counts, backups list). API test in tests/api/admin.test.ts: 404 for non-admins, every check present.
4. **Header and tabs**: AdminHeader renders the five sections with summed badges and the current section's tabs.
5. **Today**: index.vue becomes health line + Needs you + four numbers. `AdminHealthLine.vue`.
6. **Clients › Sites**: the merged table with filters and actions; dialogs move to `AdminSiteDialogs.vue`.
7. **System › Health**: `app/pages/admin/system.vue` with the checks in full, AdminDbUsage, AdminCosts (explanations folded) and AdminSlateEmail.
8. **Marketing**: Registered interest moves here behind its condition.
9. Typecheck, unit tests, admin API tests, browser check on 3006 (desktop and phone), docs (services.md, plan.md), merge.
