import { describe, expect, it } from 'vitest'
import { CANCEL_REASONS, cleanPlanInput, subscriptionItems } from '../../shared/utils/billingPlan'

describe('cleanPlanInput', () => {
    const now = new Date('2026-12-22T10:00:00Z')
    it('accepts a card plan with defaults', () => {
        const r = cleanPlanInput({ interval: 'month', amount: 1900 }, now)
        expect(r).toEqual({ ok: true, value: { interval: 'month', amount: 1900, collection: 'card', daysUntilDue: 14, firstPaymentAt: null, when: 'next', email: true } })
    })
    it('treats 0 as free', () => expect(cleanPlanInput({ interval: 'year', amount: 0 }, now)).toMatchObject({ ok: true, value: { amount: 0 } }))
    it('refuses 1 to 99 pence and over £10,000', () => {
        expect(cleanPlanInput({ interval: 'month', amount: 50 }, now)).toEqual({ ok: false, message: 'Enter £0 for free, or a price between £1 and £10,000' })
        expect(cleanPlanInput({ interval: 'month', amount: 1_000_001 }, now).ok).toBe(false)
    })
    it('refuses an unknown period', () => expect(cleanPlanInput({ interval: 'week', amount: 100 }, now)).toEqual({ ok: false, message: 'Pick how often they pay' }))
    it('keeps days to pay within 0 to 90', () => expect(cleanPlanInput({ interval: 'month', amount: 100, collection: 'invoice', daysUntilDue: 400 }, now)).toMatchObject({ value: { daysUntilDue: 90 } }))
    it('refuses a first payment in the past or over a year away', () => {
        expect(cleanPlanInput({ interval: 'month', amount: 100, firstPaymentAt: '2026-12-01' }, now)).toEqual({ ok: false, message: 'Pick a first payment date from today to a year ahead' })
        expect(cleanPlanInput({ interval: 'month', amount: 100, firstPaymentAt: '2028-01-01' }, now).ok).toBe(false)
    })
    it('reads a first payment date as midday UK time on that day', () => expect(cleanPlanInput({ interval: 'month', amount: 100, firstPaymentAt: '2027-01-05' }, now)).toMatchObject({ value: { firstPaymentAt: new Date('2027-01-05T12:00:00Z') } }))
    it('treats today as no date', () => expect(cleanPlanInput({ interval: 'month', amount: 100, firstPaymentAt: '2026-12-22' }, now)).toMatchObject({ value: { firstPaymentAt: null } }))
})
it('has the six cancel reasons', () => expect(CANCEL_REASONS.map(r => r.key)).toEqual(['price', 'usage', 'switching', 'closing', 'missing', 'other']))

describe('subscriptionItems', () => {
    it('leaves one line at the agreed price and removes old add-ons', () => {
        const items = [{ id: 'si_plan', lookupKey: 'slate_business_monthly' }, { id: 'si_pages', lookupKey: 'slate_extra_pages_monthly' }, { id: 'si_sites', lookupKey: 'slate_extra_site_monthly' }]
        expect(subscriptionItems(items, 'price_new')).toEqual([
            { id: 'si_plan', price: 'price_new' },
            { id: 'si_pages', deleted: true },
            { id: 'si_sites', deleted: true }
        ])
    })
    it('keeps a single agreed line', () => {
        expect(subscriptionItems([{ id: 'si_1', lookupKey: null }], 'price_new')).toEqual([{ id: 'si_1', price: 'price_new' }])
    })
})
