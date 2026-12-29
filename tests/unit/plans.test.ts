import { describe, expect, it } from 'vitest'
import { formatPence, limitsFor } from '../../shared/utils/plans'
import { COMPED_INCLUDED, DEFAULT_INCLUDED, type Included } from '../../shared/utils/included'
import { DOMAIN_PRICES } from '../../shared/utils/domainPrices'

const agreed: Included = { ...DEFAULT_INCLUDED, pagesPerSite: 30, blog: false }
const defaults: Included = { ...DEFAULT_INCLUDED, pagesPerSite: 12 }

describe('what an account gets', () => {
    it('gives Slate’s own sites and admins everything', () => {
        expect(limitsFor('comped', agreed, defaults)).toEqual(COMPED_INCLUDED)
    })
    it('uses what Slate agreed with the client, in every state', () => {
        for (const s of ['trial', 'active', 'past_due', 'expired'] as const) expect(limitsFor(s, agreed, defaults)).toEqual(agreed)
    })
    it('falls back to the defaults until something is agreed', () => {
        expect(limitsFor('trial', null, defaults)).toEqual(defaults)
        expect(limitsFor('active', null, defaults)).toEqual(defaults)
    })
    it('formats pence', () => {
        expect(formatPence(1500)).toBe('£15')
        expect(formatPence(1250)).toBe('£12.50')
    })
    it('prices every domain ending above zero', () => {
        for (const [ending, pence] of Object.entries(DOMAIN_PRICES)) expect(pence, ending).toBeGreaterThan(0)
    })
})
