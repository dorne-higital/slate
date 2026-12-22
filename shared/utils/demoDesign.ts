import type { Block, SiteTheme } from '../types'
import { findBlockType, SECTION_FIELDS } from './blockTypes'

/**
 * Starting a new site from a showcase demo's design (option A, 23 Dec 2026): the demo's look, the client's own
 * pages and words. Used when Dan creates a site from an application that liked a demo.
 */

// Things that belong to the demo business, not its design
const NOT_COPIED = new Set(['logo', 'logoOnDark', 'footerLogo', 'favicon'])

/** The demo's theme without its logos, favicon or preview strip. */
export function demoTheme(theme: SiteTheme): SiteTheme {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(theme ?? {})) {
        if (NOT_COPIED.has(k) || k.startsWith('headerStrip')) continue
        out[k] = v
    }
    return out as SiteTheme
}

/**
 * Each block takes the layout choices (select fields) and section options of the first block of the same kind on
 * the demo (pages in the order given, home first). Their words stay. An empty picture takes the demo's, with its
 * description, as a placeholder. Blocks the demo has no match for are left alone. Returns new blocks.
 */
export function styleLikeDemo(blocks: Block[], demoPages: Block[][]): Block[] {
    const demoBlocks = demoPages.flat()
    return blocks.map((b) => {
        const def = findBlockType(b.type)
        const source = demoBlocks.find(d => d.type === b.type)
        if (!def || !source) return b
        const props = { ...b.props }
        for (const f of [...def.fields, ...SECTION_FIELDS]) {
            const value = source.props[f.key]
            if (value === undefined) continue
            if (f.kind === 'select') props[f.key] = value
            else if (f.kind === 'image' && !props[f.key] && value) {
                props[f.key] = value
                const altKey = f.key.replace(/(Url)?$/, 'Alt')
                if (altKey !== f.key && def.fields.some(x => x.key === altKey)) props[altKey] = source.props[altKey] ?? ''
            }
        }
        return { ...b, props }
    })
}

/** A page whose first block is a photo or banner hero: the only kind a header laid over the page reads well on. */
export function opensWithPhoto(blocks: Block[]): boolean {
    const first = blocks[0]
    return first?.type === 'hero' && ['photo', 'banner', 'card'].includes(String(first.props.layout))
}
