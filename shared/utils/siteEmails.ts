import { addDays, occurrenceLabel, ukNow } from './events'

/**
 * The CMS's Emails section: emails a site sends to its customers, each editable, all in the site's own look.
 * Stored on sites.emails. The same renderer makes the preview in the CMS and the email that's sent, so they match.
 *
 * In the subject, heading and message, {first} is the person's first name, {name} their full name, {event} the
 * event's name, {date} the date and time they picked, {places} "1 place" or "3 places" and {site} the site's name.
 */

export type CustomerEmailKey = 'eventReceived' | 'eventConfirmed' | 'eventReleased' | 'accountSignIn' | 'eventCancelled'

export interface CustomerEmail {
    on: boolean
    subject: string
    heading: string
    message: string
    /** Show the event, date and places as a small table under the message */
    details: boolean
    buttonLabel: string
    /** 'event' (the event's page), 'events' (all events), 'account' (their bookings), 'signin' (the sign-in link) or an address */
    buttonTo: string
}

export interface EmailLook {
    /** The site's logo at the top (when it has one); otherwise its name */
    logo: boolean
    /**
     * card: a white card with a coloured top edge, on a light page. banner: a coloured band across the top with the
     * logo and heading on it. centred: like card, everything centred. plain: white all over, like a personal email.
     */
    layout: 'card' | 'banner' | 'centred' | 'plain'
    /** The button, top edge and banner: the theme's main colour, its accent, its dark colour, or a #hex */
    colour: string
    /** Behind the card: light grey, a pale wash of the colour, or white */
    page: 'grey' | 'tint' | 'white'
    buttonStyle: 'filled' | 'outline'
    /** Under the card. Empty: the site's name, and its phone and address from Business details */
    footer: string
}

export interface SiteEmails {
    look: EmailLook
    emails: Record<CustomerEmailKey, CustomerEmail>
}

/** What fills the {placeholders} and the details table */
export interface EmailContext {
    name: string
    event: string
    date: string
    places: number
    site: string
    eventUrl: string
    eventsUrl: string
    /** Customer accounts: the page with their bookings, and the emailed sign-in link */
    accountUrl?: string
    signInUrl?: string
}

/** The site's own bits the look uses */
export interface EmailBrand {
    name: string
    logo: string
    theme: { primary?: string, accent?: string, dark?: string }
    phone: string
    address: string
}

export const EMAIL_SUBJECT_MAX = 150
export const EMAIL_HEADING_MAX = 120
export const EMAIL_MESSAGE_MAX = 2000
export const EMAIL_FOOTER_MAX = 400

export const DEFAULT_EMAIL_LOOK: EmailLook = { logo: true, layout: 'card', colour: 'primary', page: 'grey', buttonStyle: 'filled', footer: '' }

export const DEFAULT_CUSTOMER_EMAILS: Record<CustomerEmailKey, CustomerEmail> = {
    eventReceived: {
        on: true,
        subject: 'We’ve got your request for {event}',
        heading: 'Thanks, {first}',
        message: 'We’ve got your request for {places} at {event} on {date}, and we’re holding it for you.\n\nWe’ll be in touch to confirm. If anything changes, reply to this email.',
        details: true,
        buttonLabel: 'See the event',
        buttonTo: 'event'
    },
    eventConfirmed: {
        on: true,
        subject: 'You’re booked in: {event}, {date}',
        heading: 'You’re booked in',
        message: 'Good news, {first}. Your booking for {places} at {event} on {date} is confirmed.\n\nIf you can’t make it, reply to this email so we can offer your place to someone else.',
        details: true,
        buttonLabel: 'See the event',
        buttonTo: 'event'
    },
    eventReleased: {
        on: false,
        subject: 'About your request for {event}',
        heading: 'Sorry, we can’t fit you in',
        message: 'Hi {first}, we’re sorry, but we can’t offer you a place at {event} on {date}.\n\nHave a look at our other dates, or reply to this email and we’ll help.',
        details: false,
        buttonLabel: 'See other dates',
        buttonTo: 'events'
    },
    accountSignIn: {
        on: true,
        subject: 'Your sign-in link for {site}',
        heading: 'Your sign-in link',
        message: 'Hi {first}, press the button to sign in to your {site} account. The link works once, for the next 30 minutes.\n\nIf you didn’t ask for this, you can ignore it. Nobody can sign in without this email.',
        details: false,
        buttonLabel: 'Sign in',
        buttonTo: 'signin'
    },
    eventCancelled: {
        on: true,
        subject: 'You’ve cancelled: {event}, {date}',
        heading: 'Your booking is cancelled',
        message: 'Hi {first}, you’ve cancelled {places} at {event} on {date}, so they’ve gone back for someone else to book.\n\nIf that wasn’t you, or you’d like to book again, reply to this email.',
        details: true,
        buttonLabel: 'My bookings',
        buttonTo: 'account'
    }
}

const line = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const para = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max) : '')
const pick = <T extends string>(v: unknown, ok: readonly T[], fallback: T): T => (ok.includes(v as T) ? v as T : fallback)
const isHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v)

export function cleanEmailLook(input: unknown): EmailLook {
    const r = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    const colour = typeof r.colour === 'string' && (['primary', 'accent', 'dark'].includes(r.colour) || isHex(r.colour)) ? r.colour : DEFAULT_EMAIL_LOOK.colour
    return {
        logo: r.logo !== false,
        colour,
        layout: pick(r.layout, ['card', 'banner', 'centred', 'plain'] as const, 'card'),
        page: pick(r.page, ['grey', 'tint', 'white'] as const, 'grey'),
        buttonStyle: pick(r.buttonStyle, ['filled', 'outline'] as const, 'filled'),
        footer: para(r.footer, EMAIL_FOOTER_MAX)
    }
}

export function cleanCustomerEmail(key: CustomerEmailKey, input: unknown): CustomerEmail {
    const d = DEFAULT_CUSTOMER_EMAILS[key]
    const r = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    const to = line(r.buttonTo, 500)
    // The sign-in link can't be turned off, and its button is the link
    if (key === 'accountSignIn') {
        return {
            on: true,
            subject: line(r.subject, EMAIL_SUBJECT_MAX) || d.subject,
            heading: typeof r.heading === 'string' ? line(r.heading, EMAIL_HEADING_MAX) : d.heading,
            message: typeof r.message === 'string' ? para(r.message, EMAIL_MESSAGE_MAX) || d.message : d.message,
            details: false,
            buttonLabel: (typeof r.buttonLabel === 'string' ? line(r.buttonLabel, 60) : '') || d.buttonLabel,
            buttonTo: 'signin'
        }
    }
    return {
        on: typeof r.on === 'boolean' ? r.on : d.on,
        subject: line(r.subject, EMAIL_SUBJECT_MAX) || d.subject,
        heading: typeof r.heading === 'string' ? line(r.heading, EMAIL_HEADING_MAX) : d.heading,
        message: typeof r.message === 'string' ? para(r.message, EMAIL_MESSAGE_MAX) || d.message : d.message,
        details: typeof r.details === 'boolean' ? r.details : d.details,
        buttonLabel: typeof r.buttonLabel === 'string' ? line(r.buttonLabel, 60) : d.buttonLabel,
        buttonTo: to === 'event' || to === 'events' || to === 'account' || /^https:\/\//.test(to) ? to : d.buttonTo
    }
}

export function cleanSiteEmails(input: unknown): SiteEmails {
    const r = (input && typeof input === 'object' ? input : {}) as { look?: unknown, emails?: Record<string, unknown> }
    const emails = {} as Record<CustomerEmailKey, CustomerEmail>
    for (const key of Object.keys(DEFAULT_CUSTOMER_EMAILS) as CustomerEmailKey[]) emails[key] = cleanCustomerEmail(key, r.emails?.[key])
    return { look: cleanEmailLook(r.look), emails }
}

const placesWord = (n: number) => (n === 1 ? '1 place' : `${n} places`)

/** Fills the {placeholders} */
export function fillEmail(text: string, c: EmailContext) {
    const first = c.name.trim().split(/\s+/)[0] || 'there'
    return text
        .replace(/\{first\}/gi, first)
        .replace(/\{name\}/gi, c.name.trim() || 'there')
        .replace(/\{event\}/gi, c.event)
        .replace(/\{date\}/gi, c.date)
        .replace(/\{places\}/gi, placesWord(c.places))
        .replace(/\{site\}/gi, c.site)
}

/** Made-up details for the preview and test emails: nothing about any kind of business, on a date a week from now */
export function sampleEmailContext(siteName: string, address = 'yoursite.co.uk'): EmailContext {
    const day = addDays(ukNow().slice(0, 10), 7)
    return { name: 'Alex Taylor', event: 'Your event name', date: occurrenceLabel({ date: day, start: '10:00', end: '11:00' }), places: 2, site: siteName || 'Your site', eventUrl: `https://${address}/events`, eventsUrl: `https://${address}/events`, accountUrl: `https://${address}/account`, signInUrl: `https://${address}/account/sign-in` }
}

const esc = (s: string) => s.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' })[ch]!)
// Email apps ignore web fonts, so the system font everywhere
const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`
const INK = '#1d2230'

/** The colour as a #hex, from the theme where it names one */
export function emailColour(look: Pick<EmailLook, 'colour'>, theme: EmailBrand['theme']) {
    const named = look.colour === 'primary' ? theme.primary : look.colour === 'accent' ? theme.accent : look.colour === 'dark' ? theme.dark : look.colour
    return named && isHex(named) ? named : '#2E3445'
}

/** Dark or white words, whichever reads on the colour */
function onColour(hex: string) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.55 ? INK : '#ffffff'
}

/** The colour mixed with white, for a pale page behind the card */
function wash(hex: string, amount = 0.9) {
    const mix = (i: number) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - amount) + 255 * amount).toString(16).padStart(2, '0')
    return `#${mix(1)}${mix(3)}${mix(5)}`
}

/** Where a customer email's button goes */
function buttonUrl(to: string, c: EmailContext) {
    if (to === 'event') return c.eventUrl
    if (to === 'events') return c.eventsUrl
    if (to === 'account') return c.accountUrl || c.eventsUrl
    if (to === 'signin') return c.signInUrl || c.eventsUrl
    return to
}

/** A customer email as HTML and plain text, in the site's look */
export function renderCustomerEmail(email: CustomerEmail, look: EmailLook, brand: EmailBrand, c: EmailContext) {
    return renderSiteEmail({
        subject: fillEmail(email.subject, c),
        heading: fillEmail(email.heading, c),
        message: fillEmail(email.message, c),
        rows: email.details ? [['Event', c.event], ['Date', c.date], ['Places', String(c.places)]] : [],
        button: email.buttonLabel ? { label: fillEmail(email.buttonLabel, c), url: buttonUrl(email.buttonTo, c) } : null
    }, look, brand)
}

/** Any email in the site's look: a heading, paragraphs, a label/value table and a button (customer emails, and the form reply email when it uses the site's look) */
export function renderSiteEmail(parts: { subject: string, heading: string, message: string, rows: [string, string][], button: { label: string, url: string } | null }, look: EmailLook, brand: EmailBrand) {
    const colour = emailColour(look, brand.theme)
    const centred = look.layout === 'centred'
    const align = centred ? 'center' : 'left'
    const { subject, heading, message, rows, button } = parts
    const footer = look.footer || [brand.name, brand.phone, brand.address.replace(/\n+/g, ', ')].filter(Boolean).join('\n')
    const page = look.layout === 'plain' || look.page === 'white' ? '#ffffff' : look.page === 'tint' ? wash(colour) : '#f4f5f7'
    const onBanner = onColour(colour)

    const brandMark = (on: string) => look.logo && brand.logo
        ? `<img src="${esc(brand.logo)}" alt="${esc(brand.name)}" height="40" style="display:inline-block;border:0;height:40px;width:auto;max-width:220px">`
        : `<span style="font-family:${FONT};font-size:20px;font-weight:700;color:${on}">${esc(brand.name)}</span>`
    const h1 = (on: string) => heading ? `<h1 style="margin:0 0 16px;font-family:${FONT};font-size:24px;line-height:1.25;color:${on}">${esc(heading)}</h1>` : ''
    const paras = message.split(/\n{2,}/).map(p => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#3d4352">${esc(p).replace(/\n/g, '<br>')}</p>`).join('')
    const table = rows.length
        ? `<table role="presentation" style="width:100%;border-collapse:collapse;margin:4px 0 20px;text-align:left">${rows.map(([k, v]) => `<tr><td style="padding:10px 12px 10px 0;border-top:1px solid #e6e9ee;color:#6b7182;font-size:14px;width:34%">${esc(k)}</td><td style="padding:10px 0;border-top:1px solid #e6e9ee;color:${INK};font-size:15px;font-weight:600;white-space:pre-wrap">${esc(v)}</td></tr>`).join('')}</table>`
        : ''
    const btn = button
        ? `<table role="presentation" align="${align}" style="margin:8px ${centred ? 'auto' : '0'};border-collapse:separate"><tr><td style="${look.buttonStyle === 'filled' ? `background:${colour};` : ''}border:2px solid ${colour};border-radius:8px"><a href="${esc(button.url)}" style="display:inline-block;color:${look.buttonStyle === 'filled' ? onBanner : colour};text-decoration:none;font-weight:700;font-size:16px;padding:12px 22px;font-family:${FONT}">${esc(button.label)}</a></td></tr></table>`
        : ''

    let rowsHtml: string
    if (look.layout === 'banner') {
        rowsHtml = `<tr><td style="background:${colour};border-radius:12px 12px 0 0;padding:28px 28px 22px">${brandMark(onBanner)}<div style="height:18px"></div>${h1(onBanner).replace('margin:0 0 16px', 'margin:0')}</td></tr>
<tr><td style="background:#ffffff;border:1px solid #e6e9ee;border-top:0;border-radius:0 0 12px 12px;padding:28px 28px 24px">${paras}${table}${btn}</td></tr>`
    } else if (look.layout === 'plain') {
        rowsHtml = `<tr><td style="padding:0 4px 20px">${brandMark(INK)}</td></tr>
<tr><td style="border-top:3px solid ${colour};padding:26px 4px 12px">${h1(INK)}${paras}${table}${btn}</td></tr>`
    } else {
        rowsHtml = `<tr><td style="padding:0 4px 18px;text-align:${align}">${brandMark(INK)}</td></tr>
<tr><td style="background:#ffffff;border:1px solid #e6e9ee;border-top:4px solid ${colour};border-radius:12px;padding:32px 28px 24px;text-align:${align}">${h1(INK)}${paras}${table}${btn}</td></tr>`
    }
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${page};font-family:${FONT}">
<table role="presentation" style="width:100%;background:${page};border-collapse:collapse"><tr><td align="center" style="padding:28px 12px 32px">
<table role="presentation" style="width:100%;max-width:560px;border-collapse:collapse;text-align:${align}">
${rowsHtml}
<tr><td style="padding:18px 4px 0;font-size:13px;line-height:1.6;color:#6b7182;text-align:${align}">${esc(footer).replace(/\n/g, '<br>')}</td></tr>
</table></td></tr></table></body></html>`
    const text = [heading, message, rows.map(([k, v]) => `${k}: ${v}`).join('\n'), button ? `${button.label}: ${button.url}` : '', footer ? `--\n${footer}` : ''].filter(Boolean).join('\n\n')
    return { subject, html, text }
}

/** The emails in the Emails section, in order: who gets them and when */
export const CUSTOMER_EMAILS: { key: CustomerEmailKey, name: string, when: string }[] = [
    { key: 'eventReceived', name: 'Event: request received', when: 'Sent to the person straight after they ask for a place on an event.' },
    { key: 'eventConfirmed', name: 'Event: place confirmed', when: 'Sent when you confirm their place, from People in Events or from the reply in Forms.' },
    { key: 'eventReleased', name: 'Event: place given back', when: 'Sent when you give their place back. Off to start with, as you might be giving it back because they cancelled.' },
    { key: 'accountSignIn', name: 'Account: your sign-in link', when: 'Sent when a customer asks to sign in. Always on.' },
    { key: 'eventCancelled', name: 'Event: you cancelled', when: 'Sent when a customer cancels a booking in their account.' }
]

/** Layout choices in the Emails section's look */
export const EMAIL_LAYOUTS: { value: EmailLook['layout'], label: string, desc: string }[] = [
    { value: 'card', label: 'Card', desc: 'A white card with a coloured top edge' },
    { value: 'banner', label: 'Banner', desc: 'Your logo and the heading on a band of colour' },
    { value: 'centred', label: 'Centred', desc: 'A card with everything in the middle' },
    { value: 'plain', label: 'Plain', desc: 'White all over, like a personal email' }
]

/** Customer account emails: only listed in the CMS when the site has customer accounts */
export const ACCOUNT_EMAILS: CustomerEmailKey[] = ['accountSignIn', 'eventCancelled']
