// Neon's HTTP endpoint now and then answers with a gateway error (520 and friends) or drops the
// connection, usually while the database is waking up. It can also say the database is shutting down
// or starting up, when Neon suspends or restarts it mid-query. Reads are retried; writes are not,
// because the first try may already have saved.

const GATEWAY = new Set([502, 503, 504, 520, 521, 522, 523, 524])
// Postgres's "shutting down" and "starting up" answers (admin_shutdown, crash_shutdown, cannot_connect_now)
const RESTARTING_CODES = new Set(['57P01', '57P02', '57P03'])
const RESTARTING_TEXT = /server shutting down|database system is (starting up|shutting down)|terminating connection due to administrator command/i

/** True when a failed answer means the database was going down or coming up, so asking again should work */
async function restarting(res: Response): Promise<boolean> {
    if (res.ok) return false
    if (GATEWAY.has(res.status)) return true
    try {
        const err = await res.clone().json() as { code?: string, message?: string }
        return RESTARTING_CODES.has(String(err.code)) || RESTARTING_TEXT.test(String(err.message))
    } catch {
        return false
    }
}

/** True when every query in a Neon HTTP request body only reads. */
export function onlyReads(body: unknown): boolean {
    if (typeof body !== 'string') return false
    try {
        const parsed = JSON.parse(body) as { query?: string, queries?: { query?: string }[] }
        const list = parsed.queries ?? [parsed]
        return list.length > 0 && list.every(q => typeof q.query === 'string' && /^\s*(select|with\s[\s\S]*?\)\s*select)\b/i.test(q.query) && !/\b(insert|update|delete)\b/i.test(q.query))
    } catch {
        return false
    }
}

/** A fetch that tries a read up to three times when the gateway fails or the database is restarting. */
export function retryingFetch(base: typeof fetch = fetch, waits: number[] = [150, 500]): typeof fetch {
    return (async (input: RequestInfo | URL, init?: RequestInit) => {
        const read = onlyReads(init?.body)
        for (let i = 0; ; i++) {
            const last = !read || i >= waits.length
            try {
                const res = await base(input, init)
                if (last || !(await restarting(res))) return res
                // Let go of the failed answer before asking again
                await res.body?.cancel().catch(() => {})
            } catch (e) {
                if (last) throw e
            }
            await new Promise(r => setTimeout(r, waits[i]))
        }
    }) as typeof fetch
}
