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
