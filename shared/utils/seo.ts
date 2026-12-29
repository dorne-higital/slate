/** Google shows roughly this many characters before cutting off. */
export const SEO_TITLE_MAX = 60
export const SEO_DESCRIPTION_MAX = 160

/** A title ending without any separator typed at its start (" | Larchmere" → "Larchmere"): the page adds its own */
const bareSuffix = (v: string) => v.replace(/^[\s|·:•–—-]+/, '').trim()

/** The <title> a page gets: its own search title, or its page title, plus the site's ending. */
export function fullTitle(page: { title: string, seoTitle?: string | null, path?: string }, siteName: string, seo?: SiteSeo | null) {
    const suffix = bareSuffix(seo?.titleSuffix ?? '') || siteName
    // The home page is the business itself, not a page called "Home"
    if (page.path === '/' && !page.seoTitle?.trim()) return suffix
    const base = page.seoTitle?.trim() || page.title
    // A custom search title that already names the business doesn't need the ending again
    return page.seoTitle?.trim() && base.toLowerCase().includes(siteName.toLowerCase()) ? base : `${base} | ${suffix}`
}

export function cleanSiteSeo(input: unknown): SiteSeo {
    const r = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
    const out: SiteSeo = {}
    const suffix = bareSuffix(str(r.titleSuffix, 80))
    const desc = str(r.defaultDescription, 320)
    const image = safeUrl(str(r.defaultShareImage, 1000))
    if (suffix) out.titleSuffix = suffix
    if (desc) out.defaultDescription = desc
    if (image) out.defaultShareImage = image
    const ads = cleanAdsTxt(r.appAdsTxt)
    if (ads) out.appAdsTxt = ads
    return out
}

export const ADS_TXT_MAX = 5000

/** app-ads.txt lines as typed: plain text, one record per line, no blank-line runs or stray spaces. */
export function cleanAdsTxt(input: unknown): string {
    if (typeof input !== 'string') return ''
    return input
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map(l => l.replace(/[^\x20-\x7E\t]/g, '').trim())
        .filter(l => l)
        .join('\n')
        .slice(0, ADS_TXT_MAX)
}
