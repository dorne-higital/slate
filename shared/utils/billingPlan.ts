import type { BillingInterval } from './plans'

// Plans agreed between Slate and a client, set from Admin → Billing.

export type Collection = 'card' | 'invoice'

/** The agreement Slate has set for whoever pays: their price (0 = free), period and how they pay. What's included is separate (Included). */
export interface AgreedPlan {
    /** null on a free plan */
    interval: BillingInterval | null
    /** Pence per period; 0 on a free plan */
    amount: number
    collection: Collection | null
    daysUntilDue: number | null
    firstPaymentAt: string | null
    free: boolean
}

export interface PlanInput {
    interval: BillingInterval
    amount: number
    collection: Collection
    daysUntilDue: number
    /** null = straight away */
    firstPaymentAt: Date | null
    /** For a plan already running: from the next payment, or straight away with the difference charged */
    when: 'next' | 'now'
    email: boolean
}

/**
 * The item changes that leave a subscription with just the agreed price: the agreement's line (the first that isn't an
 * old page-pack or extra-site add-on) takes the new price, and every other line is removed.
 */
export function subscriptionItems(items: { id: string, lookupKey?: string | null }[], priceId: string) {
    const keep = items.find(i => !/^slate_extra_/.test(i.lookupKey ?? '')) ?? items[0]
    return items.map(i => i === keep ? { id: i.id, price: priceId } : { id: i.id, deleted: true as const })
}

/** A free plan that's cancelled ends this many days later, so there's time to change your mind. */
export const FREE_PLAN_NOTICE_DAYS = 14

export const CANCEL_REASONS = [
    { key: 'price', label: 'Too expensive' },
    { key: 'usage', label: 'Not using it enough' },
    { key: 'switching', label: 'Moving to another provider' },
    { key: 'closing', label: 'Closing or pausing the business' },
    { key: 'missing', label: 'Missing something I need' },
    { key: 'other', label: 'Something else' }
]

const ukDay = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Europe/London' })

export function cleanPlanInput(body: unknown, now = new Date()): { ok: true, value: PlanInput } | { ok: false, message: string } {
    const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
    const interval = b.interval === 'month' || b.interval === 'year' ? b.interval : null
    if (!interval) return { ok: false, message: 'Pick how often they pay' }
    const amount = Math.round(Number(b.amount))
    if (!Number.isFinite(amount) || amount < 0 || (amount > 0 && amount < 100) || amount > 1_000_000) {
        return { ok: false, message: 'Enter £0 for free, or a price between £1 and £10,000' }
    }
    const collection: Collection = b.collection === 'invoice' ? 'invoice' : 'card'
    const days = Math.round(Number(b.daysUntilDue ?? 14))
    const daysUntilDue = Number.isFinite(days) ? Math.min(90, Math.max(0, days)) : 14
    let firstPaymentAt: Date | null = null
    if (b.firstPaymentAt) {
        const day = String(b.firstPaymentAt).slice(0, 10)
        const at = /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T12:00:00Z`) : null
        const today = ukDay(now)
        const yearAhead = ukDay(new Date(now.getTime() + 366 * 86400000))
        if (!at || isNaN(+at) || day < today || day > yearAhead) return { ok: false, message: 'Pick a first payment date from today to a year ahead' }
        if (day !== today) firstPaymentAt = at
    }
    return { ok: true, value: { interval, amount, collection, daysUntilDue, firstPaymentAt, when: b.when === 'now' ? 'now' : 'next', email: b.email !== false } }
}
