import { inlinePlain, parseRich } from './richText'
/** Where a client site's blog lives. Pages can't use this address. */
export const BLOG_PATH = '/blog'

export type PostState = 'draft' | 'scheduled' | 'published'

/** Draft, scheduled (published with a future date) or published. */
export function postState(p: { status: PageStatus, publishedAt: string | Date | null }, now = new Date()): PostState {
    if (p.status !== 'published' || !p.publishedAt) return 'draft'
    return new Date(p.publishedAt) > now ? 'scheduled' : 'published'
}

/** A short summary: the excerpt, or the start of the first paragraph. */
export function postSummary(p: { excerpt?: string | null, body: string }, max = 180): string {
    if (p.excerpt?.trim()) return p.excerpt.trim()
    const first = parseRich(p.body).find(x => x.kind === 'p')
    const text = first && first.kind === 'p' ? inlinePlain(first.c).replace(/\s+/g, ' ').trim() : ''
    return text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, '')}…` : text
}

export function readingMinutes(body: string): number {
    return Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 220))
}
