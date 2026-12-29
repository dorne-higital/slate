// Customer accounts on client sites: people who book sign in with an email link to see and cancel their bookings.
// Slate turns it on per client (Included.customerAccounts); the client then turns it on for a site (sites.customers).

export interface CustomerSettings {
    on: boolean
    /** Sign in in the site's header: a link, a button, or nothing (they can still go to /account) */
    signIn: 'link' | 'button' | 'none'
    /** Customers can cancel their own bookings… */
    cancel: boolean
    /** …up to this many hours before it starts */
    cancelHours: number
    /** Fill in name, email and phone on booking forms for signed-in customers */
    prefill: boolean
}

export const CANCEL_HOURS_MAX = 720

/** What a site sends or has stored, made safe. Off to start with */
export function cleanCustomerSettings(v: unknown): CustomerSettings {
    const r = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
    const hours = Math.round(Number(r.cancelHours))
    return {
        on: r.on === true,
        signIn: r.signIn === 'button' || r.signIn === 'none' ? r.signIn : 'link',
        cancel: r.cancel !== false,
        cancelHours: r.cancelHours === undefined || !Number.isFinite(hours) ? 24 : Math.min(CANCEL_HOURS_MAX, Math.max(0, hours)),
        prefill: r.prefill !== false
    }
}

/** An email as stored, so bookings match whatever case and spaces people typed. '' when it isn't one */
export function normaliseEmail(v: unknown): string {
    const e = typeof v === 'string' ? v.trim().toLowerCase() : ''
    return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : ''
}

/** Up to two letters for the header and the CMS: first and last name, or the email's first letter */
export function customerInitials(name: string, email: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean)
    const letters = words.length > 1 ? words[0]![0]! + words[words.length - 1]![0]! : (words[0]?.[0] ?? email.trim()[0] ?? '')
    return letters.toUpperCase()
}

export type BookingState = 'held' | 'confirmed' | 'cancelled' | 'released'

/** Where a booking (an event reply) stands */
export function bookingState(r: { eventReleased: boolean, eventConfirmedAt: Date | string | null, eventCancelledAt: Date | string | null }): BookingState {
    if (r.eventCancelledAt) return 'cancelled'
    if (r.eventReleased) return 'released'
    return r.eventConfirmedAt ? 'confirmed' : 'held'
}

/** Minutes since 1970 for a "YYYY-MM-DDTHH:MM" UK time, or null */
function minutesOf(key: string): number | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(key)
    if (!m) return null
    return Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!) / 60000
}

/** Whether a customer may still cancel a booking starting at `key`, with `now` from ukNow() */
export function cancelAllowed(key: string, s: CustomerSettings, now: string): boolean {
    if (!s.cancel) return false
    const start = minutesOf(key)
    const at = minutesOf(now)
    if (start === null || at === null) return false
    return start - at > s.cancelHours * 60
}
