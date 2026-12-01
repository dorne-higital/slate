import { findPlan, type BillingInterval } from './plans.ts'

/**
 * Launch offers (Nov 2026).
 * Founding customers: Business at £19 a month or £190 a year, for as long as they stay, for the first 10 to subscribe.
 * Applied automatically at checkout by a Stripe coupon (FOUNDING_COUPON), made by yarn stripe:setup.
 */
export const FOUNDING_COUPON = (interval: BillingInterval) => `slate_founding_${interval === 'month' ? 'monthly' : 'yearly'}`
export const foundingPrice = (interval: BillingInterval) => {
    const p = findPlan(FOUNDING.plan)!
    return (interval === 'month' ? p.monthly : p.yearly) - (interval === 'month' ? FOUNDING.monthlyOff : FOUNDING.yearlyOff)
}

/** Free first year of a UK domain on yearly Business and Studio plans, one per account. Slate buys it and doesn't invoice year one. */
export const freeDomainCovers = (domain: string) => FREE_DOMAIN_ENDINGS.some(e => domain.toLowerCase().endsWith(`.${e}`) && domain.split('.').length === e.split('.').length + 1)
export function freeDomainEligible(a: { status: string | null, plan: string | null, interval: string | null, freeDomainUsedAt: Date | string | null } | null | undefined) {
    return !!a && a.status === 'active' && (a.plan === 'business' || a.plan === 'studio') && a.interval === 'year' && !a.freeDomainUsedAt
}

// Kept last: Nuxt's auto-import scanner drops the export straight after an object or array literal
export const FREE_DOMAIN_ENDINGS = ['co.uk', 'uk', 'org.uk']
/** Prices in pence */
export const FOUNDING = { places: 10, plan: 'business' as const, monthlyOff: 1000, yearlyOff: 10000 }
