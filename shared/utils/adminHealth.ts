import { D1_PRICES, quotaLevel, type D1UsageSummary, type ResendUsageSummary } from './runningCosts'

/**
 * Admin's health line: one dot per outside service or job, so Dan only opens Cloudflare, Stripe or Resend when one
 * says to. 'unknown' means it couldn't check (grey), which never counts as a problem. The server gathers the facts
 * (server/utils/adminHealth.ts); these turn them into what the dot says.
 */
export type ServiceLevel = 'ok' | 'warn' | 'bad' | 'unknown'
export interface ServiceCheck { key: string, label: string, level: ServiceLevel, text: string, link: string }

const check = (key: string, label: string, level: ServiceLevel, text: string, link = ''): ServiceCheck => ({ key, label, level, text, link })
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const usd = (n: number) => `$${n.toFixed(2)}`

/** A GitHub check run, as much of it as the deploy dot needs */
export interface CheckRun { name: string, status: string, conclusion: string | null, details_url?: string }

/** The latest Cloudflare Workers Build on main, from GitHub's check runs (null: GitHub didn't answer) */
export function deployCheck(runs: CheckRun[] | null): ServiceCheck {
    if (!runs) return check('deploy', 'Deploy', 'unknown', 'Couldn’t check GitHub just now.')
    const build = runs.find(r => r.name.startsWith('Workers Builds'))
    if (!build) return check('deploy', 'Deploy', 'unknown', 'No Cloudflare build found for the latest change.')
    if (build.status !== 'completed') return check('deploy', 'Deploy', 'ok', 'Deploying the latest change now.', build.details_url)
    if (build.conclusion === 'success') return check('deploy', 'Deploy', 'ok', 'The latest change is live.', build.details_url)
    return check('deploy', 'Deploy', 'bad', 'The latest deploy failed. Retry it in Cloudflare.', build.details_url)
}

/** Stripe events from the last week that didn't reach Slate's webhook (failed: null when Stripe didn't answer; live: false in test mode) */
export function paymentsCheck(p: { configured: boolean, failed: number | null, live?: boolean }): ServiceCheck {
    if (!p.configured) return check('payments', 'Payments', 'unknown', 'Stripe isn’t set up on this server.')
    if (p.failed === null) return check('payments', 'Payments', 'unknown', 'Couldn’t check Stripe just now.')
    if (!p.failed) return check('payments', 'Payments', 'ok', 'Every Stripe event reached Slate this week.')
    return check('payments', 'Payments', 'warn', `${plural(p.failed, 'Stripe event', 'Stripe events')} didn’t reach Slate this week.`, p.live === false ? 'https://dashboard.stripe.com/test/webhooks' : 'https://dashboard.stripe.com/webhooks')
}

/** Whether the database answered just now, and its size and cost this month from Cloudflare's analytics (null: no analytics token) */
export function databaseCheck(answered: boolean, d1: D1UsageSummary | null): ServiceCheck {
    if (!answered) return check('database', 'Database', 'bad', 'The database isn’t answering. Check Cloudflare’s status page.', 'https://www.cloudflarestatus.com')
    if (!d1) return check('database', 'Database', 'ok', 'Answering. Add the Cloudflare analytics token to see its size.', '/admin/system')
    const size = d1.sizeGb >= 1 ? `${d1.sizeGb.toLocaleString('en-GB', { maximumFractionDigits: 1 })} GB` : `${Math.max(1, Math.round(d1.sizeGb * 1000))} MB`
    if (d1.sizeGb >= D1_PRICES.maxGb * 0.8) return check('database', 'Database', 'warn', `${size} of ${D1_PRICES.maxGb} GB. A database can’t grow past ${D1_PRICES.maxGb} GB.`, '/admin/system')
    if (d1.projectedExtra > 0) return check('database', 'Database', 'warn', `On track to go past what your plan includes, about ${usd(d1.projectedExtra)} extra.`, '/admin/system')
    return check('database', 'Database', 'ok', `${size} of ${D1_PRICES.maxGb} GB, nothing extra to pay.`, '/admin/system')
}

/** Resend's daily and monthly sending limits (null: no key on this server) */
export function emailCheck(resend: ResendUsageSummary | null): ServiceCheck {
    if (!resend) return check('email', 'Email', 'unknown', 'Resend isn’t set up on this server.')
    const levels = [quotaLevel(resend.daily), quotaLevel(resend.monthly)]
    if (levels.includes('full')) return check('email', 'Email', 'bad', 'Resend has stopped sending until the limit resets.', '/admin/system')
    if (levels.includes('near')) return check('email', 'Email', 'warn', 'Nearly at Resend’s free limit.', '/admin/system')
    const m = resend.monthly
    return check('email', 'Email', 'ok', `${m.used.toLocaleString('en-GB')}${m.limit ? ` of ${m.limit.toLocaleString('en-GB')}` : ''} emails this month.`, '/admin/system')
}

/** Kinds of error (grouped by fingerprint) seen in the last 24 hours */
export function errorsCheck(kinds: number): ServiceCheck {
    if (!kinds) return check('errors', 'Errors', 'ok', 'No new errors in the last day.', '/admin/errors')
    return check('errors', 'Errors', 'warn', `${plural(kinds, 'kind', 'kinds')} of error in the last day.`, '/admin/errors')
}

/** The newest database backup: amber once it's more than 4 days old (they run twice a week) */
export function backupsCheck(lastIso: string | null, now = Date.now()): ServiceCheck {
    if (!lastIso) return check('backups', 'Backups', 'bad', 'There are no backups yet.', '/admin/backups')
    const days = Math.floor((now - Date.parse(lastIso)) / 86_400_000)
    if (days > 4) return check('backups', 'Backups', 'warn', `The last backup is ${days} days old.`, '/admin/backups')
    return check('backups', 'Backups', 'ok', `Last backup ${new Date(lastIso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' })}.`, '/admin/backups')
}

/** Paid domains that didn't finish setting up, and connected domains with a problem */
export function domainsCheck(failedOrders: number, badDomains: number): ServiceCheck {
    const n = failedOrders + badDomains
    if (!n) return check('domains', 'Domains', 'ok', 'Every domain is working.', '/admin/domains')
    return check('domains', 'Domains', 'bad', `${plural(n, 'domain needs', 'domains need')} you.`, '/admin/domains')
}

/** The line's overall colour: the worst check, where one that couldn't check isn't a problem */
export function worstLevel(checks: ServiceCheck[]): 'ok' | 'warn' | 'bad' {
    if (checks.some(c => c.level === 'bad')) return 'bad'
    return checks.some(c => c.level === 'warn') ? 'warn' : 'ok'
}
