import { sql } from 'drizzle-orm'

// Gathers the facts behind admin's health line (shared/utils/adminHealth.ts says what each dot shows). Every part fails
// on its own, as grey rather than red. Kept 30 minutes per server, like the running costs; no timed jobs
const KEEP_MS = 30 * 60 * 1000
let kept: { at: number, data: ServiceCheck[] } | null = null

/** The latest change on main's check runs, or null if GitHub didn't answer */
async function latestRuns(): Promise<CheckRun[] | null> {
    const { githubRepo, githubToken } = useRuntimeConfig()
    if (!githubRepo) return null
    const res = await fetch(`https://api.github.com/repos/${githubRepo}/commits/main/check-runs?per_page=30`, {
        headers: { 'Accept': 'application/vnd.github+json', 'User-Agent': 'slate-admin', ...(githubToken ? { Authorization: `Bearer ${githubToken}` } : {}) }
    }).catch(() => null)
    if (!res?.ok) return null
    return ((await res.json()) as { check_runs?: CheckRun[] }).check_runs ?? []
}

/** Stripe events from the last 7 days still waiting on, or given up on by, a webhook */
async function failedStripeEvents(): Promise<number | null> {
    if (!stripeConfigured()) return null
    const since = Math.floor(Date.now() / 1000) - 7 * 86400
    const r = await stripe<{ data: unknown[] }>('GET', 'events', { delivery_success: false, limit: 100, created: { gte: since } }).catch(() => null)
    return r ? r.data.length : null
}

export async function adminHealth(fresh = false): Promise<ServiceCheck[]> {
    if (!fresh && kept && Date.now() - kept.at < KEEP_MS) return kept.data
    // If the database doesn't answer, its dot says so and the counts below read as 0 rather than hiding the line
    const [runs, stripeFailed, answered, cloudflare, resend, errorKinds, failedOrders, badDomains, backups] = await Promise.all([
        latestRuns(),
        failedStripeEvents(),
        rawNumber(sql`select 1 n`).then(() => true, () => false),
        cloudflareUsage(fresh).catch(() => null),
        resendUsage(fresh).catch(() => null),
        rawNumber(sql`select count(distinct fingerprint) n from error_logs where created_at > ${hoursAgo(24)}`).catch(() => 0),
        rawNumber(sql`select count(*) n from domain_orders where status = 'failed'`).catch(() => 0),
        rawNumber(sql`select count(*) n from domains where status = 'error'`).catch(() => 0),
        listBackups().catch(() => [] as BackupInfo[])
    ])
    const data = [
        deployCheck(runs),
        paymentsCheck({ configured: stripeConfigured(), failed: stripeFailed, live: stripeIsLive() }),
        databaseCheck(answered, cloudflare?.d1 ?? null),
        emailCheck(resend),
        errorsCheck(errorKinds),
        backupsCheck(backups[0]?.createdAt ?? null),
        domainsCheck(failedOrders, badDomains)
    ]
    kept = { at: Date.now(), data }
    return data
}
