// A site's business details (Settings › Business details): phone, email, address and opening hours.
// Contact blocks fill any empty field from here, the footer can show them, and search engines are told the hours.

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'
/** A day's hours: open and close as "09:00", or closed. A day with neither isn't shown */
export type DayHours = { open: string, close: string } | { closed: true }

export interface BusinessDetails {
    phone: string
    email: string
    /** The whole address, one line per row: what the footer, contact blocks and maps show. Built from the parts below when they're set */
    address: string
    /** The address in parts (Settings asks for each), so search engines are told which line is the town. Missing on sites saved before */
    street?: string
    town?: string
    postcode?: string
    hours: Partial<Record<DayKey, DayHours>>
    /** A line under the hours, like "Workshop hours may vary" */
    hoursNote: string
}

const DAY_NAMES: Record<DayKey, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' }
export const DAY_KEYS = Object.keys(DAY_NAMES) as DayKey[]
export const dayName = (d: DayKey) => DAY_NAMES[d]

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** "9:00" or "09:00" → "09:00"; anything else → null */
function time(v: unknown): string | null {
    const m = typeof v === 'string' ? /^(\d{1,2}):(\d{2})$/.exec(v.trim()) : null
    if (!m) return null
    const h = Number(m[1])
    const min = Number(m[2])
    return h < 24 && min < 60 ? `${String(h).padStart(2, '0')}:${m[2]}` : null
}

export interface AddressParts { street: string, town: string, postcode: string }
const lines = (v: string) => v.split('\n').map(l => l.trim()).filter(Boolean)
const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i

/**
 * The address in parts. Saved parts win; otherwise they're worked out from the old one-box address:
 * a UK postcode on the last line, the town on the line before, the rest is the street.
 * One line alone (like "Warrington") is taken as the town. Lines can also be split by commas.
 */
export function addressParts(b: { address?: string, street?: string, town?: string, postcode?: string }): AddressParts {
    if (b.street || b.town || b.postcode) return { street: lines(b.street ?? '').join('\n'), town: (b.town ?? '').trim(), postcode: (b.postcode ?? '').trim().toUpperCase() }
    let rows = lines(b.address ?? '')
    if (rows.length === 1) rows = rows[0]!.split(',').map(l => l.trim()).filter(Boolean)
    const postcode = rows.length && UK_POSTCODE.test(rows[rows.length - 1]!) ? rows.pop()!.toUpperCase() : ''
    const town = rows.pop() ?? ''
    return { street: rows.join('\n'), town, postcode }
}

/** The parts back as one address, a line each */
export const joinAddress = (p: AddressParts) => [...lines(p.street), p.town.trim(), p.postcode.trim()].filter(Boolean).join('\n')

/** Rebuilds business details from what was sent, keeping only what's allowed */
export function cleanBusinessDetails(input: unknown): BusinessDetails {
    const r = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    const email = str(r.email, 120).toLowerCase()
    const rawHours = (r.hours && typeof r.hours === 'object' ? r.hours : {}) as Record<string, unknown>
    const hours: BusinessDetails['hours'] = {}
    for (const d of DAY_KEYS) {
        const v = (rawHours[d] && typeof rawHours[d] === 'object' ? rawHours[d] : null) as Record<string, unknown> | null
        if (!v) continue
        if (v.closed === true) {
            hours[d] = { closed: true }
            continue
        }
        const open = time(v.open)
        const close = time(v.close)
        if (open && close) hours[d] = { open, close }
    }
    // Sent in parts (Settings): keep them and build the address from them. Sent as one box (older callers): keep it as it is
    const sentParts = ['street', 'town', 'postcode'].some(k => typeof r[k] === 'string')
    const parts = sentParts ? { street: lines(str(r.street, 200)).join('\n'), town: str(r.town, 80), postcode: str(r.postcode, 12).toUpperCase() } : null
    return {
        phone: str(r.phone, 40),
        email: EMAIL.test(email) ? email : '',
        address: parts ? joinAddress(parts) : lines(str(r.address, 300)).join('\n'),
        ...(parts ? parts : {}),
        hours,
        hoursNote: str(r.hoursNote, 200)
    }
}

/** "09:00" → "9am", "08:30" → "8:30am", "12:00" → "12pm" */
function niceTime(t: string) {
    const [h = 0, m = 0] = t.split(':').map(Number)
    const suffix = h < 12 ? 'am' : 'pm'
    const h12 = h % 12 || 12
    return `${h12}${m ? `:${String(m).padStart(2, '0')}` : ''}${suffix}`
}
const dayText = (h: DayHours) => ('closed' in h ? 'Closed' : `${niceTime(h.open)} to ${niceTime(h.close)}`)

/** Opening hours as lines, grouping days in a row with the same times: "Monday to Thursday: 9am to 5pm" */
export function hoursLines(hours: BusinessDetails['hours']): string[] {
    const lines: string[] = []
    let start: DayKey | null = null
    let prev: DayKey | null = null
    let text = ''
    const flush = () => {
        if (start && prev) lines.push(`${start === prev ? dayName(start) : `${dayName(start)} to ${dayName(prev)}`}: ${text}`)
    }
    for (const d of DAY_KEYS) {
        const h = hours[d]
        const t = h ? dayText(h) : ''
        if (t && t === text && prev && DAY_KEYS.indexOf(prev) === DAY_KEYS.indexOf(d) - 1) {
            prev = d
            continue
        }
        flush()
        start = t ? d : null
        prev = t ? d : null
        text = t
    }
    flush()
    return lines
}

/** The open days for search engines (schema.org OpeningHoursSpecification) */
export function openingHoursSpec(hours: BusinessDetails['hours']) {
    return DAY_KEYS.flatMap((d) => {
        const h = hours[d]
        return h && !('closed' in h) ? [{ '@type': 'OpeningHoursSpecification', 'dayOfWeek': `https://schema.org/${dayName(d)}`, 'opens': h.open, 'closes': h.close }] : []
    })
}

const SHORT: Record<DayKey, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' }

/** Opening hours as table rows: one per open day ("09:30 - 16:00"); closed days next to each other share a row */
export function hoursRows(hours: BusinessDetails['hours']): { days: string, time: string }[] {
    const rows: { days: string, time: string }[] = []
    let closedRun: DayKey[] = []
    const flush = () => {
        if (!closedRun.length) return
        const days = closedRun.length === 1 ? dayName(closedRun[0]!) : closedRun.length === 2 ? `${SHORT[closedRun[0]!]} / ${SHORT[closedRun[1]!]}` : `${SHORT[closedRun[0]!]} to ${SHORT[closedRun[closedRun.length - 1]!]}`
        rows.push({ days, time: 'Closed' })
        closedRun = []
    }
    for (const d of DAY_KEYS) {
        const h = hours[d]
        if (h && 'closed' in h) {
            closedRun.push(d)
            continue
        }
        flush()
        if (h) rows.push({ days: dayName(d), time: `${h.open} - ${h.close}` })
    }
    flush()
    return rows
}

const oneLine = (text: string | undefined) => (text ?? '').split('\n').map(l => l.trim()).filter(Boolean).join(', ')

/**
 * Where a map points: the address typed into the block, exactly as typed, or else the address in Settings.
 * The Settings one is searched with the business name, so Google pins the business rather than every matching street address.
 * `place` is shown to visitors; `query` goes to Google.
 */
export function mapPlace(own: string | undefined, settingsAddress: string | undefined, businessName: string): { place: string, query: string } {
    const typed = oneLine(own)
    if (typed) return { place: typed, query: typed }
    const place = oneLine(settingsAddress)
    return { place, query: place ? [businessName.trim(), place].filter(Boolean).join(', ') : '' }
}
