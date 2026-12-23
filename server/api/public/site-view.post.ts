/**
 * One page view on a client site, sent by site-views.client.ts, for exact visitor counts on the site's Overview.
 * Stores the address, the page and whether it started a visit: nothing about the person. Browsers only.
 * It waits in storage and reaches the database within the hour (server/utils/viewQueue.ts), so a visit doesn't
 * wake the database; which site it was, whether stats are on and the hourly limit are worked out then.
 * Never fails loudly (a beacon can't do anything with an error).
 */
export default defineEventHandler(async (event) => {
    setResponseStatus(event, 204)
    const host = getRequestHost(event, { xForwardedHost: true }) || ''
    if (!host || isAppHost(host, useRuntimeConfig().public.appHost)) return null
    if (!describeAgent(getHeader(event, 'user-agent') ?? '')) return null
    const body = await readBody(event).catch(() => null)
    const view = cleanSiteView(typeof body === 'string' ? safeJson(body) : body)
    if (!view) return null
    if (tooMany(host)) return null
    await queueSiteView({ host: stripPort(host).toLowerCase(), ...view, at: Date.now() })
    return null
})

// A rough brake on a flood of fake views (the real limits are applied in the hourly save): per address, per Worker
const recent = new Map<string, { minute: number, n: number }>()
function tooMany(host: string) {
    const minute = Math.floor(Date.now() / 60000)
    const r = recent.get(host)
    if (!r || r.minute !== minute) {
        if (recent.size > 500) recent.clear()
        recent.set(host, { minute, n: 1 })
        return false
    }
    return ++r.n > 120
}

function safeJson(s: string): unknown {
    try {
        return JSON.parse(s)
    } catch {
        return null
    }
}
