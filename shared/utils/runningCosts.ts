// Admin's running-costs row: Resend email quota and Cloudflare usage, summarised from their APIs.
// Cloudflare prices are its list prices on Workers Paid and R2 (December 2026); Cloudflare's Billing page has the real figure.

export interface ResendQuota { used: number, limit: number | null, resetsAt: string }
export interface ResendUsageSummary { daily: ResendQuota, monthly: ResendQuota }

type RawQuota = { used?: number, limit?: number | null, resets_at?: string } | undefined
const quota = (q: RawQuota): ResendQuota => ({ used: Number(q?.used ?? 0), limit: q?.limit == null ? null : Number(q.limit), resetsAt: q?.resets_at ?? '' })

/** Resend's GET /usage answer, kept to the email quotas */
export function summariseResendUsage(raw: { emails?: { daily?: RawQuota, monthly?: RawQuota } }): ResendUsageSummary {
    return { daily: quota(raw.emails?.daily), monthly: quota(raw.emails?.monthly) }
}

/** How close a quota is: '' fine, 'near' from 80%, 'full' at the limit */
export function quotaLevel(q: ResendQuota): '' | 'near' | 'full' {
    if (!q.limit) return ''
    if (q.used >= q.limit) return 'full'
    return q.used >= q.limit * 0.8 ? 'near' : ''
}

export const CLOUDFLARE_PRICES = {
    hostnames: { included: 100, each: 0.10 },
    requests: { included: 10_000_000, perMillion: 0.30 },
    cpuMs: { included: 30_000_000, perMillion: 0.02 },
    storageGb: { included: 10, perGb: 0.015 },
    classA: { included: 1_000_000, perMillion: 4.50 },
    classB: { included: 10_000_000, perMillion: 0.36 }
}

// R2 operations that count as Class A (writes and lists); deletes and aborts are free; everything else is Class B
const CLASS_A = new Set(['ListBuckets', 'PutBucket', 'ListObjects', 'PutObject', 'CopyObject', 'CompleteMultipartUpload', 'CreateMultipartUpload', 'UploadPart', 'UploadPartCopy', 'ListMultipartUploads', 'ListParts', 'PutBucketEncryption', 'PutBucketCors', 'PutBucketLifecycleConfiguration', 'PutBucketStorageClass', 'LifecycleStorageTierTransition'])
const FREE_OPS = new Set(['DeleteObject', 'DeleteObjects', 'DeleteBucket', 'AbortMultipartUpload'])

export interface CloudflareUsageInput {
    hostnames: number
    /** null when the token can't read account analytics */
    analytics: {
        requests: number
        cpuMs: number
        storageBytes: number
        ops: { action: string, requests: number }[]
    } | null
}

export interface CloudflareUsageSummary {
    hostnames: number
    requests: number | null
    cpuMs: number | null
    storageGb: number | null
    classA: number | null
    classB: number | null
    /** Estimated cost past what the plan includes this month, in USD */
    extra: number
    /** On current pace by the end of the month */
    projectedExtra: number
}

const over = (used: number, included: number) => Math.max(0, used - included)

/** D1 on Workers Paid (Cloudflare's pricing page, October 2026). One database can't grow past 10 GB */
export const D1_PRICES = {
    rowsRead: { included: 25_000_000_000, perMillion: 0.001 },
    rowsWritten: { included: 50_000_000, perMillion: 1.00 },
    storageGb: { included: 5, perGb: 0.75 },
    maxGb: 10
}
export interface D1UsageInput { rowsRead: number, rowsWritten: number, sizeBytes: number }
export interface D1UsageSummary { rowsRead: number, rowsWritten: number, sizeGb: number, extra: number, projectedExtra: number }

/** The database this month: rows read and written so far, its size now, and the cost past what the plan includes */
export function summariseD1Usage(input: D1UsageInput, now = new Date()): D1UsageSummary {
    const P = D1_PRICES
    const day = now.getUTCDate() - 1 + (now.getUTCHours() * 60 + now.getUTCMinutes()) / 1440
    const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate()
    const pace = day > 0.5 ? daysInMonth / day : 1
    const sizeGb = input.sizeBytes / 1e9
    const rows = (read: number, written: number) => over(read, P.rowsRead.included) / 1e6 * P.rowsRead.perMillion + over(written, P.rowsWritten.included) / 1e6 * P.rowsWritten.perMillion
    const stored = over(sizeGb, P.storageGb.included) * P.storageGb.perGb
    return {
        rowsRead: input.rowsRead,
        rowsWritten: input.rowsWritten,
        sizeGb,
        extra: stored + rows(input.rowsRead, input.rowsWritten),
        projectedExtra: stored + rows(input.rowsRead * pace, input.rowsWritten * pace)
    }
}

export function summariseCloudflareUsage(input: CloudflareUsageInput, now = new Date()): CloudflareUsageSummary {
    const P = CLOUDFLARE_PRICES
    const day = now.getUTCDate() - 1 + (now.getUTCHours() * 60 + now.getUTCMinutes()) / 1440
    const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate()
    const pace = day > 0.5 ? daysInMonth / day : 1
    const hostCost = over(input.hostnames, P.hostnames.included) * P.hostnames.each
    const a = input.analytics
    if (!a) return { hostnames: input.hostnames, requests: null, cpuMs: null, storageGb: null, classA: null, classB: null, extra: hostCost, projectedExtra: hostCost }
    let classA = 0
    let classB = 0
    for (const o of a.ops) {
        if (FREE_OPS.has(o.action)) continue
        if (CLASS_A.has(o.action)) classA += o.requests
        else classB += o.requests
    }
    const storageGb = a.storageBytes / 1e9
    // Hostnames and storage are charged on what you have; requests, CPU and operations grow through the month
    const running = (r: number, c: number, ca: number, cb: number) =>
        over(r, P.requests.included) / 1e6 * P.requests.perMillion
        + over(c, P.cpuMs.included) / 1e6 * P.cpuMs.perMillion
        + over(ca, P.classA.included) / 1e6 * P.classA.perMillion
        + over(cb, P.classB.included) / 1e6 * P.classB.perMillion
    const fixed = hostCost + over(storageGb, P.storageGb.included) * P.storageGb.perGb
    return {
        hostnames: input.hostnames,
        requests: a.requests,
        cpuMs: a.cpuMs,
        storageGb,
        classA,
        classB,
        extra: fixed + running(a.requests, a.cpuMs, classA, classB),
        projectedExtra: fixed + running(a.requests * pace, a.cpuMs * pace, classA * pace, classB * pace)
    }
}
