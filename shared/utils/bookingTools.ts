// Every booking app the Booking block can use. Each is connected in Integrations › Bookings (one link per app).
// inPage: the app lets its booking page sit inside another site (its own help says so); everything else is a
// Book now button that opens the app in a new tab, which always works.

export type BookingKey = 'calendly' | 'timely' | 'fresha' | 'treatwell' | 'setmore' | 'simplybook' | 'acuity' | 'square' | 'phorest' | 'booksy' | 'cliniko' | 'resdiary' | 'opentable'

export interface BookingTool {
    key: BookingKey
    name: string
    /** Host names a pasted link may be on (Calendly and Timely have their own formats) */
    hosts?: RegExp
    /** The business's own subdomain is the booking page, so a link with no path is fine */
    rootOk?: boolean
    inPage: (link: string) => boolean
    /** The address to frame or link to, from the saved value */
    src: (link: string) => string
}

const asIs = (link: string) => link
const host = (link: string) => {
    try {
        return new URL(link).hostname
    } catch {
        return ''
    }
}
const path = (link: string) => {
    try {
        return new URL(link).pathname
    } catch {
        return ''
    }
}

// The order 'The one you've connected' picks from when several are connected
export const BOOKING_TOOLS: BookingTool[] = [
    { key: 'calendly', name: 'Calendly', inPage: () => true, src: l => `${l.replace(/\/$/, '')}?hide_gdpr_banner=1&embed_type=Inline` },
    { key: 'timely', name: 'Timely', inPage: () => true, src: l => `https://bookings.gettimely.com/${encodeURIComponent(l)}/bb/book` },
    { key: 'fresha', name: 'Fresha', hosts: /^(www\.)?fresha\.com$/, inPage: () => false, src: asIs },
    { key: 'treatwell', name: 'Treatwell', hosts: /^(www\.|widget\.)?treatwell\.(co\.uk|ie)$/, inPage: l => host(l).startsWith('widget.'), src: asIs },
    { key: 'setmore', name: 'Setmore', hosts: /^([a-z0-9-]+\.)?setmore\.com$/, rootOk: true, inPage: () => true, src: asIs },
    { key: 'simplybook', name: 'SimplyBook.me', hosts: /^[a-z0-9-]+\.simplybook\.(me|it|net|asia|cc)$/, rootOk: true, inPage: () => true, src: asIs },
    { key: 'acuity', name: 'Acuity Scheduling', hosts: /^([a-z0-9-]+\.as\.me|([a-z0-9-]+\.)?acuityscheduling\.com)$/, rootOk: true, inPage: () => true, src: asIs },
    { key: 'square', name: 'Square Appointments', hosts: /^(book\.squareup\.com|squareup\.com|[a-z0-9-]+\.square\.site)$/, rootOk: true, inPage: () => false, src: asIs },
    { key: 'phorest', name: 'Phorest', hosts: /^((www\.)?phorest\.com|([a-z0-9-]+\.)?phorest\.me)$/, inPage: () => false, src: asIs },
    { key: 'booksy', name: 'Booksy', hosts: /^(www\.)?booksy\.com$/, inPage: () => false, src: asIs },
    { key: 'cliniko', name: 'Cliniko', hosts: /^[a-z0-9-]+\.cliniko\.com$/, rootOk: true, inPage: () => false, src: asIs },
    // A ResDiary widget address (booking.resdiary.com/widget/…) is made to sit in a page; anything else is a button
    { key: 'resdiary', name: 'ResDiary', hosts: /^((booking|www)\.)?resdiary\.com$/, inPage: l => path(l).toLowerCase().startsWith('/widget/'), src: asIs },
    { key: 'opentable', name: 'OpenTable', hosts: /^(www\.)?opentable\.(co\.uk|com|ie)$/, inPage: () => false, src: asIs }
]

export const findBookingTool = (key: string) => BOOKING_TOOLS.find(t => t.key === key)
