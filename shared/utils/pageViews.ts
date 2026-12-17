/**
 * Slate's own page view counts for slatecms.co.uk (Admin → Marketing): exact, cookie-free, nothing that identifies a person.
 * The browser sends { path, ref, visit } (plugins/slate-analytics.client.ts); the server adds country and these UA labels.
 */

/** Pages that aren't marketing: the CMS, admin, account and invite pages */
export const PRIVATE_PATHS = /^\/(sites|admin|account|invite)(\/|$)/

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|curl|wget|python|node-fetch|axios|go-http|java\/|httpclient|monitor|uptime/i

/** Device, browser and system for a user agent, or null for robots and anything that isn't a browser. */
export function describeAgent(ua: string): { device: string, browser: string, os: string } | null {
    if (!ua || BOT.test(ua) || !/^Mozilla\//.test(ua)) return null
    const os = /iPad/.test(ua) ? 'iPadOS'
        : /iPhone|iPod/.test(ua) ? 'iOS'
            : /Android/.test(ua) ? 'Android'
                : /Windows/.test(ua) ? 'Windows'
                    : /Mac OS X|Macintosh/.test(ua) ? 'macOS'
                        : /CrOS/.test(ua) ? 'ChromeOS'
                            : /Linux/.test(ua) ? 'Linux' : 'Other'
    const browser = /Edg\//.test(ua) ? 'Edge'
        : /OPR\/|Opera/.test(ua) ? 'Opera'
            : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
                : /Firefox\/|FxiOS/.test(ua) ? 'Firefox'
                    : /Chrome\/|CriOS/.test(ua) ? 'Chrome'
                        : /Safari\//.test(ua) ? 'Safari' : 'Other'
    const device = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'Tablet'
        : /Mobi|iPhone|iPod|Android/.test(ua) ? 'Mobile' : 'Desktop'
    return { device, browser, os }
}

/** Checks what a client site's browser sent: a page path (no query) and whether it starts a visit. */
export function cleanSiteView(input: unknown): { path: string, visit: boolean } | null {
    if (!input || typeof input !== 'object') return null
    const i = input as Record<string, unknown>
    if (typeof i.path !== 'string' || !i.path.startsWith('/') || i.path.startsWith('//') || i.path.length > 300) return null
    const path = i.path.split(/[?#]/)[0]!.replace(/\/+$/, '') || '/'
    if (path.startsWith('/api/') || path.startsWith('/_')) return null
    return { path, visit: i.visit === true }
}

/** Checks what a browser sent: a public page path (no query), another site's hostname, and whether it starts a visit. */
export function cleanView(input: unknown, appHost: string): { path: string, ref: string | null, visit: boolean } | null {
    if (!input || typeof input !== 'object') return null
    const i = input as Record<string, unknown>
    if (typeof i.path !== 'string' || !i.path.startsWith('/') || i.path.startsWith('//') || i.path.length > 300) return null
    const path = i.path.split(/[?#]/)[0]!.replace(/\/+$/, '') || '/'
    if (PRIVATE_PATHS.test(path)) return null
    let ref = typeof i.ref === 'string' ? i.ref.trim().toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 120) : ''
    const host = appHost.replace(/:\d+$/, '').toLowerCase()
    if (ref === host || ref === `www.${host}`) ref = ''
    return { path, ref: ref || null, visit: i.visit === true }
}
