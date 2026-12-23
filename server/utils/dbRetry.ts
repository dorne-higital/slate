// Neon's HTTP endpoint now and then answers with a gateway error (520 and friends) or drops the
// connection, usually while the database is waking up. Reads are retried; writes are not, because
// the first try may already have saved.

const GATEWAY = new Set([502, 503, 504, 520, 521, 522, 523, 524])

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

/** A fetch that tries a read up to three times when the gateway fails. */
export function retryingFetch(base: typeof fetch = fetch, waits: number[] = [150, 500]): typeof fetch {
    return (async (input: RequestInfo | URL, init?: RequestInit) => {
        const read = onlyReads(init?.body)
        for (let i = 0; ; i++) {
            const last = !read || i >= waits.length
            try {
                const res = await base(input, init)
                if (last || !GATEWAY.has(res.status)) return res
                // Let go of the failed answer before asking again
                await res.body?.cancel().catch(() => {})
            } catch (e) {
                if (last) throw e
            }
            await new Promise(r => setTimeout(r, waits[i]))
        }
    }) as typeof fetch
}
