// Reviews of Slate from the people it builds sites for (Review Slate in the CMS, Admin › Reviews)

export type ReviewNameStyle = 'full' | 'first' | 'business'

export interface SlateReviewInput {
    rating: number
    text: string
    nameStyle: ReviewNameStyle
    siteId: string | null
    showLink: boolean
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Checks what someone sent from Review Slate. Permission to show it is required. */
export function cleanSlateReview(input: unknown): { value: SlateReviewInput } | { error: string } {
    const b = (input ?? {}) as Record<string, unknown>
    const rating = Number(b.rating)
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: 'Choose from one to five stars' }
    const text = String(b.text ?? '').trim().slice(0, 1000)
    if (!text) return { error: 'Add a few words about Slate' }
    if (b.permission !== true) return { error: 'Tick the box to let Slate show your review' }
    const nameStyle = REVIEW_NAME_STYLES.some(s => s.value === b.nameStyle) ? b.nameStyle as ReviewNameStyle : 'full'
    const siteId = typeof b.siteId === 'string' && UUID.test(b.siteId) ? b.siteId : null
    return { value: { rating, text, nameStyle, siteId, showLink: !!siteId && b.showLink === true } }
}

/** The name a review goes out under, as the reviewer chose */
export function reviewerName(name: string, business: string | null | undefined, style: ReviewNameStyle | string): string {
    const first = name.trim().split(/\s+/)[0] ?? name
    if (!business) return style === 'first' ? first : name
    if (style === 'business') return business
    return `${style === 'first' ? first : name}, ${business}`
}

/** Edited since Dan marked it as used, so the wording on his sites is out of date */
export function reviewChanged(r: { status: string, text: string, rating: number, usedText: string | null, usedRating: number | null }): boolean {
    return r.status === 'used' && (r.text !== r.usedText || r.rating !== r.usedRating)
}

// Kept last: Nuxt's auto-import scanner drops exports that follow an exported array literal
export const REVIEW_NAME_STYLES: { value: ReviewNameStyle, label: string }[] = [
    { value: 'full', label: 'My full name and business' },
    { value: 'first', label: 'My first name and business' },
    { value: 'business', label: 'Just my business' }
]
