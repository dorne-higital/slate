import { describe, expect, it } from 'vitest'
import { accountStatus } from '../../server/utils/billing'

type Account = Parameters<typeof accountStatus>[0]
const acc = (a: Record<string, unknown>) => ({ trialEndsAt: null, status: null, stripeSubscriptionId: null, ...a }) as unknown as Account
const day = 86400000

describe('billing status', () => {
    it('no billing record: free', () => {
        expect(accountStatus(null, false)).toBe('comped')
    })

    it('a record that never had a trial or a plan (made for a special price or a one-off invoice): still free', () => {
        expect(accountStatus(acc({ stripeCustomerId: 'cus_x' }), false)).toBe('comped')
    })

    it('trial running, then over', () => {
        expect(accountStatus(acc({ trialEndsAt: new Date(Date.now() + day) }), false)).toBe('trial')
        expect(accountStatus(acc({ trialEndsAt: new Date(Date.now() - day) }), false)).toBe('expired')
    })

    it('a subscription that ended is paused, not free', () => {
        expect(accountStatus(acc({ trialEndsAt: new Date(0), status: 'canceled' }), false)).toBe('expired')
    })

    it('paying and behind on payment', () => {
        expect(accountStatus(acc({ status: 'active', stripeSubscriptionId: 'sub_x' }), false)).toBe('active')
        expect(accountStatus(acc({ status: 'past_due', stripeSubscriptionId: 'sub_x' }), false)).toBe('past_due')
    })
})
