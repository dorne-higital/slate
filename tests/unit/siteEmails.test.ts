import { describe, expect, it } from 'vitest'
import { cleanSiteEmails, DEFAULT_CUSTOMER_EMAILS, DEFAULT_EMAIL_LOOK, fillEmail, renderCustomerEmail, sampleEmailContext } from '../../shared/utils/siteEmails'

const brand = { name: 'Little Movers', logo: 'https://example.com/logo.png', theme: { primary: '#7a3ff2', accent: '#ffd23f', dark: '#1b1530' }, phone: '01234 567890', address: '1 High St\nTown' }
const c = { ...sampleEmailContext('Little Movers', 'littlemovers.co.uk'), name: 'Jane Smith', event: 'Toddler play', date: 'Sat 10 Jan · 9:30–11:00am', eventUrl: 'https://littlemovers.co.uk/events/toddler-play', places: 1 }

describe('customer emails (the Emails section)', () => {
    it('fills in Slate’s words and look for a site that has never changed them', () => {
        const s = cleanSiteEmails(null)
        expect(s.emails.eventReceived).toEqual(DEFAULT_CUSTOMER_EMAILS.eventReceived)
        expect(s.emails.eventReleased.on).toBe(false)
        expect(s.look).toMatchObject({ layout: 'card', colour: 'primary', page: 'grey', logo: true })
    })

    it('keeps what was changed and throws away junk', () => {
        const s = cleanSiteEmails({
            look: { layout: 'banner', colour: '#ABCDEF', page: 'nope', buttonStyle: 'outline', footer: '  Hi  ' },
            emails: { eventConfirmed: { on: false, subject: '', heading: '', message: 'Yes {first}', buttonTo: 'javascript:alert(1)' } }
        })
        expect(s.look).toMatchObject({ layout: 'banner', colour: '#ABCDEF', page: 'grey', buttonStyle: 'outline', footer: 'Hi' })
        expect(s.emails.eventConfirmed).toMatchObject({ on: false, subject: DEFAULT_CUSTOMER_EMAILS.eventConfirmed.subject, heading: '', message: 'Yes {first}', buttonTo: 'event' })
        expect(cleanSiteEmails({ look: { colour: 'red; background:url(x)' } }).look.colour).toBe('primary')
    })

    it('fills the placeholders', () => {
        expect(fillEmail('Hi {first}, {places} at {event} on {date} · {site}', c)).toBe('Hi Jane, 1 place at Toddler play on Sat 10 Jan · 9:30–11:00am · Little Movers')
        expect(fillEmail('{places}', { ...c, places: 3 })).toBe('3 places')
        // The preview's made-up details don't belong to any kind of business
        expect(sampleEmailContext('Connelly Upholstery').event).toBe('Your event name')
        expect(fillEmail('Hi {first}', { ...c, name: '' })).toBe('Hi there')
    })

    it('renders each layout in the site’s colour, escaping what people typed', () => {
        for (const layout of ['card', 'banner', 'centred', 'plain'] as const) {
            const look = { ...cleanSiteEmails(null).look, layout }
            const r = renderCustomerEmail(DEFAULT_CUSTOMER_EMAILS.eventReceived, look, brand, { ...c, name: '<b>Jane</b> Smith' })
            expect(r.subject).toBe('We’ve got your request for Toddler play')
            expect(r.html).toContain('#7a3ff2')
            expect(r.html).toContain('&lt;b&gt;Jane&lt;/b&gt;')
            expect(r.html).not.toContain('<b>Jane')
            expect(r.html).toContain('https://littlemovers.co.uk/events/toddler-play')
            expect(r.text).toContain('Event: Toddler play')
        }
        const banner = renderCustomerEmail(DEFAULT_CUSTOMER_EMAILS.eventReceived, { ...cleanSiteEmails(null).look, layout: 'banner', colour: 'accent' }, brand, c)
        // Dark words on a light (yellow) banner and button
        expect(banner.html).toContain('background:#ffd23f')
        expect(banner.html).toContain('color:#1d2230')
        // No logo: the site's name instead
        expect(renderCustomerEmail(DEFAULT_CUSTOMER_EMAILS.eventReceived, cleanSiteEmails(null).look, { ...brand, logo: '' }, c).html).toContain('>Little Movers</span>')
    })
})

describe('customer account emails', () => {
    const brand = { name: 'Hollin Pottery', logo: '', theme: {}, phone: '', address: '' }
    const c = { ...sampleEmailContext('Hollin Pottery', 'hollin.test'), signInUrl: 'https://hollin.test/account/sign-in?t=abc', accountUrl: 'https://hollin.test/account' }
    it('keep the sign-in link on, with its button going to the link', () => {
        const e = cleanSiteEmails({ emails: { accountSignIn: { on: false, buttonTo: 'events', buttonLabel: '' } } }).emails.accountSignIn
        expect(e.on).toBe(true)
        expect(e.buttonTo).toBe('signin')
        expect(e.buttonLabel).toBe('Sign in')
        expect(renderCustomerEmail(e, DEFAULT_EMAIL_LOOK, brand, c).html).toContain('https://hollin.test/account/sign-in?t=abc')
    })
    it('let other emails’ buttons go to My bookings', () => {
        const e = cleanSiteEmails({ emails: { eventConfirmed: { buttonTo: 'account' } } }).emails.eventConfirmed
        expect(e.buttonTo).toBe('account')
        expect(renderCustomerEmail(e, DEFAULT_EMAIL_LOOK, brand, c).html).toContain('https://hollin.test/account')
        expect(cleanSiteEmails({}).emails.eventCancelled.buttonTo).toBe('account')
    })
})
