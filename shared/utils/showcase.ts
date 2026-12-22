/**
 * The demo sites shown on slatecms.co.uk's front page (platform setting 'showcase'), in display order.
 * Each demo carries a "Make it yours" button; an application made from it starts from the demo's design.
 */
export interface ShowcaseEntry {
    siteId: string
    /** What kind of business it is, e.g. Café */
    kind: string
    /** One line about the design */
    blurb: string
    /** A picture of the demo's home page */
    image: string
    /** A bigger, fuller build: shown as a wide card under the others */
    wide?: boolean
}

/** A front page card: the entry plus the site's name and address */
export interface ShowcaseCard {
    slug: string
    name: string
    kind: string
    blurb: string
    image: string
    url: string
    wide?: boolean
}

export const SHOWCASE_MAX = 6

const SITE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const words = (v: unknown, max: number) => typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : ''
const picture = (v: unknown) => {
    const s = typeof v === 'string' ? v.trim() : ''
    return /^https:\/\/[^\s"'<>]+$/i.test(s) || /^\/(?!\/)[^\s"'<>]*$/.test(s) ? s.slice(0, 500) : ''
}

/** The list as saved: real site ids, once each, words trimmed, safe picture addresses, at most SHOWCASE_MAX. */
export function cleanShowcase(input: unknown): ShowcaseEntry[] {
    if (!Array.isArray(input)) return []
    const seen = new Set<string>()
    const out: ShowcaseEntry[] = []
    for (const raw of input) {
        const e = (raw ?? {}) as Record<string, unknown>
        const siteId = typeof e.siteId === 'string' ? e.siteId.toLowerCase() : ''
        if (!SITE_ID.test(siteId) || seen.has(siteId)) continue
        seen.add(siteId)
        out.push({ siteId, kind: words(e.kind, 40), blurb: words(e.blurb, 140), image: picture(e.image), ...(e.wide === true ? { wide: true } : {}) })
        if (out.length === SHOWCASE_MAX) break
    }
    return out
}
