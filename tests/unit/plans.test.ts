import { describe, expect, it } from 'vitest'
import { findPlan, formatPence, limitsFor, PAGE_PACK, pageLimit, pagePackPrice, PLANS, priceLookupKey } from '../../shared/utils/plans'
import { DOMAIN_PRICES } from '../../shared/utils/domainPrices'

describe('plans', () => {
    it('charges ten months for a year', () => {
        for (const p of PLANS) expect(p.yearly).toBe(p.monthly * 10)
    })
    it('names Stripe prices consistently', () => {
        expect(priceLookupKey('business', 'month')).toBe('slate_business_monthly')
        expect(priceLookupKey('studio', 'year')).toBe('slate_studio_yearly')
    })
    it('gives trials Business limits and expired plans Starter limits', () => {
        expect(limitsFor('trial', null)).toEqual(findPlan('business')!.limits)
        expect(limitsFor('expired', null)).toEqual(findPlan('starter')!.limits)
    })
    it('puts no Slate branding on any plan', () => {
        for (const p of PLANS) expect(p.limits.slateBadge, p.key).toBe(false)
    })
    it('puts food and drink menus on Business and Studio', () => {
        expect(PLANS.map(p => p.limits.foodMenus)).toEqual([false, true, true])
        expect(limitsFor('trial', null).foodMenus).toBe(true)
    })
    it('makes each plan a step up: 5, 20 and 100 pages', () => {
        expect(PLANS.map(p => p.limits.pagesPerSite)).toEqual([5, 20, 100])
    })
    it('keeps Starter to the basics: one form, just you, no blog or booking', () => {
        const l = findPlan('starter')!.limits
        expect(l.formsPerSite).toBe(1)
        expect(l.peoplePerSite).toBe(1)
        expect(l.blog).toBe(false)
        expect(l.integrations).not.toContain('calendly')
        expect(l.integrations).toEqual(expect.arrayContaining(['ga4', 'whatsapp', 'googleVerify', 'stats']))
    })
    it('gives Business the things that win customers: blog, booking, every integration, a team', () => {
        const l = findPlan('business')!.limits
        expect(l.blog).toBe(true)
        expect(l.integrations).toBe('all')
        expect(l.peoplePerSite).toBeGreaterThanOrEqual(5)
    })
    it('sells packs of 10 extra pages for £5 a month (£50 a year), on Business only', () => {
        expect(PAGE_PACK).toEqual({ pages: 10, monthly: 500, yearly: 5000 })
        expect(PLANS.filter(p => p.limits.pagePacks).map(p => p.key)).toEqual(['business'])
        expect(pagePackPrice('month')).toBe(500)
        expect(pagePackPrice('year')).toBe(5000)
    })
    it('adds bought packs to the page limit only where the plan allows them', () => {
        expect(pageLimit(findPlan('business')!.limits, 2)).toBe(40)
        expect(pageLimit(findPlan('business')!.limits, 0)).toBe(20)
        expect(pageLimit(findPlan('starter')!.limits, 3)).toBe(5)
        expect(pageLimit(findPlan('studio')!.limits, 1)).toBe(100)
    })
    it('keeps each plan at least as generous as the one below', () => {
        for (let i = 1; i < PLANS.length; i++) {
            const [a, b] = [PLANS[i - 1]!.limits, PLANS[i]!.limits]
            for (const k of ['sites', 'pagesPerSite', 'formsPerSite', 'peoplePerSite', 'storageBytes'] as const) expect(b[k], `${PLANS[i]!.key} ${k}`).toBeGreaterThanOrEqual(a[k])
        }
    })
    it('formats pence', () => {
        expect(formatPence(900)).toBe('£9')
        expect(formatPence(29550)).toBe('£295.50')
    })
    it('prices every domain ending above zero', () => {
        for (const [ending, pence] of Object.entries(DOMAIN_PRICES)) expect(pence, ending).toBeGreaterThan(0)
    })
})
