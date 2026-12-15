// Tints (Theme › Colours) handed out to items in turn, or picked per item. The class names are in blocks.css.
import { safeUrl } from './blockTypes'

/** An item's tint: its own pick (tint1–4 or white), else the next in turn */
export function tintClass(i: number, pick?: string | null): string {
    if (pick && /^tint[1-4]$/.test(pick)) return `blk-tint-${pick.slice(4)}`
    if (pick === 'white') return 'blk-tint-white'
    return `blk-tint-${(i % 4) + 1}`
}

/** Lines of a "one per line" field, trimmed, empty ones left out */
export function lines(text: string | null | undefined, max = 20): string[] {
    return (text ?? '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, max)
}

/** "Words | /address" lines (quick replies, links): the address is checked like any other link */
export function linkLines(text: string | null | undefined, max = 8): { label: string, url: string }[] {
    return lines(text, max).map((l) => {
        const [label = '', url = ''] = l.split('|').map(p => p.trim())
        return { label, url: safeUrl(url) || '' }
    }).filter(l => l.label)
}

/** A project category's tint: categories take tints 1–4 in the order they first appear in the site's projects */
export function categoryTint(category: string | null | undefined, projects: { category?: string | null }[]): string {
    if (!category) return 'blk-tint-white'
    const cats = [...new Set(projects.map(p => p.category).filter(Boolean))]
    const i = cats.indexOf(category)
    return `blk-tint-${(Math.max(i, 0) % 4) + 1}`
}

/** "More like this": up to three other projects, the same category first, then in the list's own order */
export function moreProjects<T extends { path: string, category?: string | null }>(path: string, category: string | null | undefined, projects: T[], n = 3): T[] {
    const others = projects.filter(p => p.path !== path)
    const same = category ? others.filter(p => p.category === category) : []
    return [...same, ...others.filter(p => !same.includes(p))].slice(0, n)
}
