import { describe, expect, it } from 'vitest'
import { activeSiteFilters, matchesSiteFilters, NO_SITE_FILTERS, sitePlanOptions } from '../../shared/utils/siteFilters'

const now = new Date('2026-12-22T12:00:00Z').getTime()
const daysAgo = (n: number) => new Date(now - n * 86_400_000).toISOString()
const site = (over: Partial<Parameters<typeof matchesSiteFilters>[0]> = {}) => ({ stage: 'live' as const, createdAt: daysAgo(3), pageCount: 8, billing: { status: 'active' as const, plan: '£40/mo' }, ...over })
const f = (over: Partial<typeof NO_SITE_FILTERS> = {}) => ({ ...NO_SITE_FILTERS, ...over })

describe('admin site filters', () => {
    it('shows everything but deleted sites with no filters set', () => {
        expect(matchesSiteFilters(site(), f(), now)).toBe(true)
        expect(matchesSiteFilters(site({ stage: 'deleted' }), f(), now)).toBe(false)
        expect(matchesSiteFilters(site({ stage: 'deleted' }), f({ stage: 'deleted' }), now)).toBe(true)
    })
    it('filters by status', () => {
        expect(matchesSiteFilters(site({ stage: 'staging' }), f({ stage: 'live' }), now)).toBe(false)
        expect(matchesSiteFilters(site({ stage: 'staging' }), f({ stage: 'staging' }), now)).toBe(true)
    })
    it('filters by billing state', () => {
        expect(matchesSiteFilters(site(), f({ plan: 'active' }), now)).toBe(true)
        expect(matchesSiteFilters(site(), f({ plan: 'trial' }), now)).toBe(false)
        expect(matchesSiteFilters(site({ billing: { status: 'trial', plan: null } }), f({ plan: 'trial' }), now)).toBe(true)
        expect(matchesSiteFilters(site(), f({ plan: 'comped' }), now)).toBe(false)
    })
    it('filters by when it was made', () => {
        expect(matchesSiteFilters(site({ createdAt: daysAgo(20) }), f({ created: '7' }), now)).toBe(false)
        expect(matchesSiteFilters(site({ createdAt: daysAgo(20) }), f({ created: '30' }), now)).toBe(true)
        expect(matchesSiteFilters(site({ createdAt: daysAgo(120) }), f({ created: 'older' }), now)).toBe(true)
        expect(matchesSiteFilters(site({ createdAt: daysAgo(20) }), f({ created: 'older' }), now)).toBe(false)
    })
    it('filters by how built-out it is', () => {
        expect(matchesSiteFilters(site({ pageCount: 1 }), f({ pages: 'empty' }), now)).toBe(true)
        expect(matchesSiteFilters(site({ pageCount: 3 }), f({ pages: 'small' }), now)).toBe(true)
        expect(matchesSiteFilters(site({ pageCount: 3 }), f({ pages: 'built' }), now)).toBe(false)
    })
    it('counts the filters in use and lists paying first', () => {
        expect(activeSiteFilters(f({ stage: 'live', pages: 'built' }))).toBe(2)
        expect(sitePlanOptions().map(o => o.value)).toEqual(['any', 'active', 'trial', 'past_due', 'expired', 'comped'])
        expect(sitePlanOptions().some(o => /Starter|Business|Studio/.test(o.label))).toBe(false)
    })
})
