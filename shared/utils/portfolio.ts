// Portfolio: pictures in the media library can be starred as favourites and put in categories,
// and the Portfolio block shows favourites or a category, so a page updates when new work is added.

/** One picture as the Portfolio block sees it */
export interface PortfolioImage {
    id: string
    url: string
    alt: string
    width: number | null
    height: number | null
    favourite: boolean
    categories: string[]
}

export type PortfolioSource = 'favourites' | 'category' | 'all'

/** A category name: single spaces, up to 40 characters */
export const cleanMediaCategory = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, 40).trim() : '')

/** A picture's categories: no empties, no repeats (ignoring case), at most 20 */
export function cleanMediaCategories(v: unknown): string[] {
    if (!Array.isArray(v)) return []
    const out: string[] = []
    for (const raw of v) {
        const c = cleanMediaCategory(raw)
        if (c && !out.some(o => o.toLowerCase() === c.toLowerCase())) out.push(c)
        if (out.length === 20) break
    }
    return out
}

/** Every category used in a library, alphabetically */
export function mediaCategoriesOf(items: { categories: string[] }[]): string[] {
    const seen = new Map<string, string>()
    for (const i of items) for (const c of i.categories) if (!seen.has(c.toLowerCase())) seen.set(c.toLowerCase(), c)
    return [...seen.values()].sort((a, b) => a.localeCompare(b))
}

/**
 * The pictures one Portfolio block shows, in library order:
 *  favourites — every starred picture
 *  category   — one category (optionally only its favourites)
 *  all        — everything in any category (the block shows category filters)
 */
export function portfolioImages<T extends { favourite: boolean, categories: string[] }>(
    items: T[],
    opts: { source: PortfolioSource, category?: string, onlyFavourites?: boolean, count?: number }
): T[] {
    const want = (opts.category ?? '').trim().toLowerCase()
    let list = items.filter((i) => {
        if (opts.source === 'favourites') return i.favourite
        if (opts.source === 'all') return i.categories.length > 0
        return !!want && i.categories.some(c => c.toLowerCase() === want) && (!opts.onlyFavourites || i.favourite)
    })
    if (opts.count && opts.count > 0) list = list.slice(0, opts.count)
    return list
}
