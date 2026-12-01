import { describe, expect, it } from 'vitest'
import { FOUNDING, foundingPrice, FREE_DOMAIN_ENDINGS, freeDomainEligible, freeDomainCovers } from '../../shared/utils/offers'

describe('founding customer offer', () => {
    it('is Business for £19 a month (or £190 a year), for the first 10 customers', () => {
        expect(FOUNDING.places).toBe(10)
        expect(FOUNDING.plan).toBe('business')
        expect(foundingPrice('month')).toBe(1900)
        expect(foundingPrice('year')).toBe(19000)
    })
})

describe('free domain for a year', () => {
    const yearly = { status: 'active', plan: 'business', interval: 'year', freeDomainUsedAt: null }
    it('comes with yearly Business and Studio, once per account', () => {
        expect(freeDomainEligible(yearly)).toBe(true)
        expect(freeDomainEligible({ ...yearly, plan: 'studio' })).toBe(true)
        expect(freeDomainEligible({ ...yearly, plan: 'starter' })).toBe(false)
        expect(freeDomainEligible({ ...yearly, interval: 'month' })).toBe(false)
        expect(freeDomainEligible({ ...yearly, status: 'trialing' })).toBe(false)
        expect(freeDomainEligible({ ...yearly, freeDomainUsedAt: new Date() })).toBe(false)
        expect(freeDomainEligible(null)).toBe(false)
    })
    it('covers the UK endings', () => {
        expect(FREE_DOMAIN_ENDINGS).toEqual(['co.uk', 'uk', 'org.uk'])
        expect(freeDomainCovers('bramble.co.uk')).toBe(true)
        expect(freeDomainCovers('bramble.org.uk')).toBe(true)
        expect(freeDomainCovers('bramble.uk')).toBe(true)
        expect(freeDomainCovers('bramble.com')).toBe(false)
    })
})
