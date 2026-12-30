// Admin's running-costs row: Resend's email quota and Cloudflare's usage this month (shared/utils/runningCosts.ts).
// Neither touches the database. Each answer is kept for 30 minutes per server.
const KEEP_MS = 30 * 60 * 1000
const kept = new Map<string, { at: number, data: unknown }>()
async function keep<T>(name: string, fresh: boolean, get: () => Promise<T>): Promise<T> {
    const k = kept.get(name)
    if (!fresh && k && Date.now() - k.at < KEEP_MS) return k.data as T
    const data = await get()
    kept.set(name, { at: Date.now(), data })
    return data
}

/** Emails sent today and this month against Resend's limits, or null with no key */
export async function resendUsage(fresh = false): Promise<ResendUsageSummary | null> {
    const key = useRuntimeConfig().resendApiKey
    if (!key) return null
    return keep('resend', fresh, async () => {
        const res = await fetch('https://api.resend.com/usage', { headers: { Authorization: `Bearer ${key}` } })
        if (!res.ok) {
            throw createError({ statusCode: 502, statusMessage: res.status === 401 || res.status === 403
                ? 'Resend didn’t accept the API key for usage. Make a full-access key in Resend (API keys) and set it again with wrangler secret put NUXT_RESEND_API_KEY.'
                : `Resend answered ${res.status}. Try again later.` })
        }
        return summariseResendUsage(await res.json() as Parameters<typeof summariseResendUsage>[0])
    })
}

async function cfJson<T>(url: string, token: string, body?: unknown): Promise<T> {
    const res = await fetch(url, {
        method: body ? 'POST' : 'GET',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined
    })
    return await res.json() as T
}

let accountId = ''
const ANALYTICS = `query($account: String!, $from: Date!, $since: Date!) {
    viewer { accounts(filter: { accountTag: $account }) {
        workers: workersInvocationsAdaptive(limit: 100, filter: { date_geq: $from }) { sum { requests cpuTimeUs } }
        storage: r2StorageAdaptiveGroups(limit: 100, filter: { date_geq: $since }, orderBy: [date_DESC]) { max { payloadSize metadataSize } dimensions { bucketName date } }
        ops: r2OperationsAdaptiveGroups(limit: 100, filter: { date_geq: $from }) { sum { requests } dimensions { actionType } }
    } }
}`
interface AnalyticsAnswer {
    data?: { viewer: { accounts: {
        workers: { sum: { requests: number, cpuTimeUs: number } }[]
        storage: { max: { payloadSize: number, metadataSize: number }, dimensions: { bucketName: string, date: string } }[]
        ops: { sum: { requests: number }, dimensions: { actionType: string } }[]
    }[] } }
    errors?: { message: string }[]
}

// The database, asked separately so a problem here never hides the rest of the card. Every D1 database on the account
// is counted (normally just slate); storage is each one's latest day
const D1_ANALYTICS = `query($account: String!, $from: Date!, $since: Date!) {
    viewer { accounts(filter: { accountTag: $account }) {
        rows: d1AnalyticsAdaptiveGroups(limit: 1000, filter: { date_geq: $from }) { sum { rowsRead rowsWritten } }
        size: d1StorageAdaptiveGroups(limit: 100, filter: { date_geq: $since }, orderBy: [date_DESC]) { max { databaseSizeBytes } dimensions { databaseId date } }
    } }
}`
interface D1Answer {
    data?: { viewer: { accounts: {
        rows: { sum: { rowsRead: number, rowsWritten: number } }[]
        size: { max: { databaseSizeBytes: number }, dimensions: { databaseId: string, date: string } }[]
    }[] } }
    errors?: { message: string }[]
}

export interface CloudflareCard { usage: CloudflareUsageSummary, analytics: 'ok' | 'no-token' | 'denied', d1: D1UsageSummary | null }

/** Client domains (custom hostnames) and, with the analytics token, Worker requests, R2 and D1 this month. Null if Cloudflare isn't set up */
export async function cloudflareUsage(fresh = false): Promise<CloudflareCard | null> {
    const { cloudflareApiToken: token, cloudflareZoneId: zone, cloudflareAnalyticsToken } = useRuntimeConfig()
    if (!token || !zone) return null
    return keep('cloudflare', fresh, async () => {
        const hosts = await cfJson<{ success: boolean, result_info?: { total_count: number } }>(`https://api.cloudflare.com/client/v4/zones/${zone}/custom_hostnames?per_page=1`, token)
        if (!hosts.success) throw createError({ statusCode: 502, statusMessage: 'Cloudflare didn’t answer about client domains. Try again in a minute.' })
        const hostnames = hosts.result_info?.total_count ?? 0
        const now = new Date()
        const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10)
        const since = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10)
        let analytics: CloudflareUsageInput['analytics'] = null
        let state: CloudflareCard['analytics'] = cloudflareAnalyticsToken ? 'ok' : 'no-token'
        if (cloudflareAnalyticsToken) {
            if (!accountId) accountId = (await cfJson<{ result?: { account: { id: string } } }>(`https://api.cloudflare.com/client/v4/zones/${zone}`, token)).result?.account.id ?? ''
            const r = await cfJson<AnalyticsAnswer>('https://api.cloudflare.com/client/v4/graphql', cloudflareAnalyticsToken, { query: ANALYTICS, variables: { account: accountId, from, since } })
            const a = r.data?.viewer.accounts[0]
            if (!a || r.errors?.length) state = 'denied'
            else {
                // Storage: each bucket's latest day
                const latest = new Map<string, number>()
                for (const s of a.storage) if (!latest.has(s.dimensions.bucketName)) latest.set(s.dimensions.bucketName, s.max.payloadSize + s.max.metadataSize)
                analytics = {
                    requests: a.workers.reduce((n, w) => n + w.sum.requests, 0),
                    cpuMs: a.workers.reduce((n, w) => n + w.sum.cpuTimeUs, 0) / 1000,
                    storageBytes: [...latest.values()].reduce((n, b) => n + b, 0),
                    ops: a.ops.map(o => ({ action: o.dimensions.actionType, requests: o.sum.requests }))
                }
            }
        }
        let d1: D1UsageSummary | null = null
        if (state === 'ok') {
            const r = await cfJson<D1Answer>('https://api.cloudflare.com/client/v4/graphql', cloudflareAnalyticsToken, { query: D1_ANALYTICS, variables: { account: accountId, from, since } }).catch(() => null)
            const a = r?.data?.viewer.accounts[0]
            if (a && !r?.errors?.length) {
                const latest = new Map<string, number>()
                for (const s of a.size) if (!latest.has(s.dimensions.databaseId)) latest.set(s.dimensions.databaseId, s.max.databaseSizeBytes)
                d1 = summariseD1Usage({
                    rowsRead: a.rows.reduce((n, x) => n + x.sum.rowsRead, 0),
                    rowsWritten: a.rows.reduce((n, x) => n + x.sum.rowsWritten, 0),
                    sizeBytes: [...latest.values()].reduce((n, b) => n + b, 0)
                })
            } else console.error('[costs] Cloudflare didn’t answer about D1', r?.errors?.[0]?.message ?? '')
        }
        return { usage: summariseCloudflareUsage({ hostnames, analytics }), analytics: state, d1 }
    })
}
