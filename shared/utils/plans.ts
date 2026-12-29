import type { AgreedPlan } from './billingPlan'
import { COMPED_INCLUDED, type Included } from './included'

// Billing for Slate's clients. There are no plan tiers: each client has an agreement (price and how they pay, AgreedPlan)
// and what it includes (Included), both set in Admin › Clients.

export type BillingInterval = 'month' | 'year'

export const TRIAL_DAYS = 14

export const formatPence = (p: number) => `£${(p / 100).toFixed(p % 100 ? 2 : 0)}`
export const formatGB = (bytes: number) => `${Math.round(bytes / 1024 ** 3)} GB`

/**
 * Where an account stands:
 *  comped   — no bill (Slate's own sites, platform admins, sites from before billing)
 *  trial    — inside the free trial
 *  active   — paying, or on a free agreement (includes past_due while Stripe retries the card)
 *  expired  — trial over or plan ended: client sites are paused until a plan is agreed
 */
export type BillingStatus = 'comped' | 'trial' | 'active' | 'past_due' | 'expired'

export interface BillingSummary {
    status: BillingStatus
    interval: BillingInterval | null
    trialEndsAt: string | null
    currentPeriodEnd: string | null
    cancelAtPeriodEnd: boolean
    /** What's included right now: everything for Slate's own sites, the defaults on a trial, else the client's own */
    limits: Included
    payerName: string | null
    youPay: boolean
    /** The agreement Slate has set up for whoever pays (Admin › Clients) */
    agreed: AgreedPlan | null
    /** A card plan is waiting for them to add their card */
    waitingForCard: boolean
    /** A platform admin looking at the payer's own Billing page */
    viewingAs?: { name: string }
}

/** What's included for an account in this state: its own agreement, or the defaults while it has none */
export function limitsFor(status: BillingStatus, included: Included | null, defaults: Included): Included {
    if (status === 'comped') return COMPED_INCLUDED
    // Trials and paying or free clients alike get what Slate has set for them, or the defaults until it does
    return included ?? defaults
}
