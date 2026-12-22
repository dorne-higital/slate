// The site list filters on the admin dashboard: status, plan, when it was made and how built-out it is.

export interface SiteFilters {
    /** a SiteStage, or 'any' (every stage except deleted) */
    stage: 'any' | SiteStage
    /** 'any', a billing status (trial, past_due, expired, comped), or 'plan:<name>' for a paying plan */
    plan: string
    created: 'any' | '7' | '30' | '90' | 'older'
    pages: 'any' | 'empty' | 'small' | 'built'
}

export const NO_SITE_FILTERS: SiteFilters = { stage: 'any', plan: 'any', created: 'any', pages: 'any' }

export const SITE_CREATED_OPTIONS = [
    { value: 'any', label: 'Any date' },
    { value: '7', label: 'Made in the last 7 days' },
    { value: '30', label: 'Made in the last 30 days' },
    { value: '90', label: 'Made in the last 90 days' },
    { value: 'older', label: 'Made over 90 days ago' }
] as const

export const SITE_PAGES_OPTIONS = [
    { value: 'any', label: 'Any size' },
    { value: 'empty', label: 'Barely started (0 to 1 page)' },
    { value: 'small', label: '2 to 5 pages' },
    { value: 'built', label: '6 pages or more' }
] as const

/** The plan dropdown: paying plans first, then the other billing states */
export function sitePlanOptions(planNames: string[]) {
    return [
        { value: 'any', label: 'Any plan' },
        ...planNames.map(n => ({ value: `plan:${n}`, label: n })),
        { value: 'trial', label: 'Free trial' },
        { value: 'past_due', label: 'Payment failed' },
        { value: 'expired', label: 'Paused after trial' },
        { value: 'comped', label: 'No bill' }
    ]
}

interface FilterableSite { stage: SiteStage, createdAt: string, pageCount: number, billing: { status: BillingStatus, plan: string | null } }

export function matchesSiteFilters(s: FilterableSite, f: SiteFilters, now = Date.now()): boolean {
    // Deleted sites only show when asked for
    if (f.stage === 'any' ? s.stage === 'deleted' : s.stage !== f.stage) return false
    if (f.plan !== 'any') {
        if (f.plan.startsWith('plan:')) {
            if (s.billing.plan !== f.plan.slice(5)) return false
        } else if (s.billing.status !== f.plan) return false
    }
    if (f.created !== 'any') {
        const days = (now - new Date(s.createdAt).getTime()) / 86_400_000
        if (f.created === 'older' ? days <= 90 : days > Number(f.created)) return false
    }
    if (f.pages === 'empty' && s.pageCount > 1) return false
    if (f.pages === 'small' && (s.pageCount < 2 || s.pageCount > 5)) return false
    if (f.pages === 'built' && s.pageCount < 6) return false
    return true
}

/** How many filters are set, for the "Clear filters" link */
export const activeSiteFilters = (f: SiteFilters) => (Object.keys(f) as (keyof SiteFilters)[]).filter(k => f[k] !== 'any').length
