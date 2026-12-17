// Handing a site Slate built (a demo) over to the business it's for: they become its owner and its payer.

export interface HandOver {
    name: string
    email: string
    /** Take off the "website preview" strip and let search engines find every page */
    goLive: boolean
}

export function cleanHandOver(input: unknown): { value: HandOver } | { error: string } {
    const b = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    const name = typeof b.name === 'string' ? b.name.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 120) : ''
    const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : ''
    if (!name) return { error: 'Add their name' }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) return { error: 'That email address doesn’t look right' }
    return { value: { name, email, goLive: b.goLive === true } }
}

// "A website preview for …, made with Slate" (the first demos) or "A preview site for …"
const PREVIEW = /^a (website preview|preview site) for\b/i

/** The theme without a demo's preview strip text. Anything else on the strip stays. */
export function withoutPreviewStrip<T extends { headerStrip?: boolean, headerStripLeft?: string, headerStripRight?: string }>(theme: T | null | undefined): T {
    if (!theme) return {} as T
    // Newer demos put it on the right, beside the dot
    if (PREVIEW.test(theme.headerStripRight ?? '')) {
        const left = theme.headerStripLeft ?? ''
        return { ...theme, headerStrip: !!left && theme.headerStrip !== false, headerStripRight: '' }
    }
    if (!PREVIEW.test(theme.headerStripLeft ?? '')) return theme
    const rest = theme.headerStripRight ?? ''
    return { ...theme, headerStrip: !!rest && theme.headerStrip !== false, headerStripLeft: rest, headerStripRight: '' }
}
