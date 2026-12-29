import { describe, expect, it } from 'vitest'
import { bookingState, cancelAllowed, cleanCustomerSettings, customerInitials, normaliseEmail } from '../../shared/utils/customers'

const on = cleanCustomerSettings({ on: true })

describe('customer settings', () => {
    it('start off, with sensible choices for when they’re turned on', () => {
        expect(cleanCustomerSettings(null)).toEqual({ on: false, signIn: 'link', cancel: true, cancelHours: 24, prefill: true })
    })
    it('keep only known values', () => {
        expect(cleanCustomerSettings({ on: true, signIn: 'button', cancel: false, cancelHours: 48.4, prefill: false })).toEqual({ on: true, signIn: 'button', cancel: false, cancelHours: 48, prefill: false })
        expect(cleanCustomerSettings({ on: 'yes', signIn: 'banner', cancelHours: -5 })).toMatchObject({ on: false, signIn: 'link', cancelHours: 0 })
        expect(cleanCustomerSettings({ cancelHours: 99999 }).cancelHours).toBe(720)
    })
})

describe('emails and initials', () => {
    it('match whatever case and spaces people typed', () => {
        expect(normaliseEmail(' Sam.Taylor@Example.com ')).toBe('sam.taylor@example.com')
        expect(normaliseEmail('not an email')).toBe('')
        expect(normaliseEmail(42)).toBe('')
    })
    it('give up to two letters', () => {
        expect(customerInitials('Sam Taylor', 'sam@x.com')).toBe('ST')
        expect(customerInitials('  priya ', 'p@x.com')).toBe('P')
        expect(customerInitials('Mary Jane Watson', 'm@x.com')).toBe('MW')
        expect(customerInitials('', 'jo.lin@x.com')).toBe('J')
    })
})

describe('bookings', () => {
    it('are held, confirmed, cancelled or given back', () => {
        expect(bookingState({ eventReleased: false, eventConfirmedAt: null, eventCancelledAt: null })).toBe('held')
        expect(bookingState({ eventReleased: false, eventConfirmedAt: '2026-12-01T10:00:00Z', eventCancelledAt: null })).toBe('confirmed')
        expect(bookingState({ eventReleased: true, eventConfirmedAt: null, eventCancelledAt: '2026-12-01T10:00:00Z' })).toBe('cancelled')
        expect(bookingState({ eventReleased: true, eventConfirmedAt: null, eventCancelledAt: null })).toBe('released')
    })
    it('can be cancelled up to the site’s cut-off', () => {
        expect(cancelAllowed('2027-01-10T10:00', on, '2027-01-08T10:00')).toBe(true)
        expect(cancelAllowed('2027-01-10T10:00', on, '2027-01-09T10:00')).toBe(false)
        expect(cancelAllowed('2027-01-10T10:00', on, '2027-01-09T09:59')).toBe(true)
        expect(cancelAllowed('2027-01-10T10:00', { ...on, cancelHours: 0 }, '2027-01-10T09:59')).toBe(true)
        expect(cancelAllowed('2027-01-10T10:00', { ...on, cancelHours: 0 }, '2027-01-10T10:00')).toBe(false)
        expect(cancelAllowed('2027-01-10T10:00', { ...on, cancel: false }, '2026-12-01T10:00')).toBe(false)
        expect(cancelAllowed('nonsense', on, '2026-12-01T10:00')).toBe(false)
    })
})
