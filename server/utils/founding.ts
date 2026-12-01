/**
 * Founding customer places left: FOUNDING.places minus everyone who has used either founding coupon.
 * Counted from Stripe and kept for a few minutes per Worker, so busy pages don't call Stripe every time.
 * 0 when the coupons don't exist (yarn stripe:setup not run) or Stripe isn't set up, so the offer simply disappears.
 */
let cached: { left: number, at: number } | null = null

export async function foundingPlacesLeft(): Promise<number> {
    if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.left
    let left = 0
    if (stripeConfigured()) {
        try {
            const coupons = await Promise.all((['month', 'year'] as const).map(i => stripe<{ times_redeemed: number, valid: boolean }>('GET', `coupons/${FOUNDING_COUPON(i)}`)))
            const used = coupons.reduce((n, c) => n + (c.times_redeemed ?? 0), 0)
            left = coupons.every(c => c.valid) ? Math.max(0, FOUNDING.places - used) : 0
        } catch {
            left = 0
        }
    }
    cached = { left, at: Date.now() }
    return left
}

/** After a checkout, count again next time */
export function forgetFoundingCount() {
    cached = null
}
