// Events: pages with kind = 'event' at /events/{slug}, with their details in pages.event (EventMeta).
// An event is one-off (one or more set dates) or repeating (chosen weekdays and times between two dates).
// Each date and time it runs is an "occurrence", keyed "YYYY-MM-DDTHH:MM". Times are the site's local (UK) time.

/** Where event pages live: /events/{slug} */
export const EVENTS_PATH = '/events'

/** How far ahead a repeating event's dates are worked out */
export const EVENT_HORIZON_DAYS = 365

/** At most this many dates per event, one-off or repeating */
export const EVENT_MAX_OCCURRENCES = 400

/** Most places one enquiry can ask for */
export const EVENT_MAX_PLACES_EACH = 10

const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

/** A real calendar date as YYYY-MM-DD, or '' */
function cleanDate(v: unknown): string {
    if (typeof v !== 'string' || !DATE_RE.test(v)) return ''
    const [y, m, d] = v.split('-').map(Number) as [number, number, number]
    const t = new Date(Date.UTC(y, m - 1, d))
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? v : ''
}

/** A 24-hour time as HH:MM, or '' */
const cleanTime = (v: unknown) => (typeof v === 'string' && TIME_RE.test(v) ? v : '')

/** Monday = 0 … Sunday = 6, for a YYYY-MM-DD date */
export function weekdayOf(date: string): number {
    const [y, m, d] = date.split('-').map(Number) as [number, number, number]
    return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7
}

/** A date moved on by some days */
export function addDays(date: string, days: number): string {
    const [y, m, d] = date.split('-').map(Number) as [number, number, number]
    return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** Now in the UK, as "YYYY-MM-DDTHH:MM" (sites are UK businesses; times are entered in UK time) */
export function ukNow(at: Date = new Date()): string {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(at).map(p => [p.type, p.value]))
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

/** "9:00am", "12:30pm" */
export function formatTime(t: string): string {
    if (!t) return ''
    const [h, m] = t.split(':').map(Number) as [number, number]
    return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`
}

/** "9:00–10:30am", "11:00am–1:00pm", "9:00am", or '' for all day */
export function formatTimes(start: string, end: string): string {
    if (!start) return ''
    if (!end) return formatTime(start)
    const a = formatTime(start)
    const b = formatTime(end)
    return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -2)}–${b}` : `${a}–${b}`
}

/** "Tue 5 Jan", with the year when it isn't this one ("Tue 5 Jan 2027") */
export function formatDate(date: string, thisYear = '', long = false): string {
    const [y, m, d] = date.split('-').map(Number) as [number, number, number]
    const day = (long ? DAY_LONG : DAY_SHORT)[weekdayOf(date)]
    const month = (long ? MONTH_LONG : MONTH_SHORT)[m - 1]
    return `${day} ${d} ${month}${thisYear && String(y) !== thisYear ? ` ${y}` : ''}`
}

/** Pieces for a date badge: day number, short month, short weekday */
export function dateParts(date: string): { day: string, month: string, weekday: string, monthLong: string, year: string } {
    const [y, m, d] = date.split('-').map(Number) as [number, number, number]
    return { day: String(d), month: MONTH_SHORT[m - 1]!, monthLong: MONTH_LONG[m - 1]!, weekday: DAY_SHORT[weekdayOf(date)]!, year: String(y) }
}

/** One date an event runs, as a visitor picks it: "Tue 5 Jan · 9:00–10:30am" */
export function occurrenceLabel(o: { date: string, start: string, end: string }, thisYear = ''): string {
    const times = formatTimes(o.start, o.end)
    return times ? `${formatDate(o.date, thisYear)} · ${times}` : formatDate(o.date, thisYear)
}

/** Keeps only valid event details (used on every save). */
export function cleanEventMeta(input: unknown): EventMeta {
    const t = (input && typeof input === 'object' ? input : {}) as Record<string, any>
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
    const img = (v: unknown) => {
        const u = safeUrl(str(v, 1000))
        return u.startsWith('/media/') || u.startsWith('https://') ? u : ''
    }
    const times = (v: unknown, max: number) => (Array.isArray(v) ? v : []).slice(0, max)
        .map((x: Record<string, unknown>) => ({ start: cleanTime(x?.start), end: cleanTime(x?.end) }))
        .map(x => (x.end && x.start && x.end <= x.start ? { ...x, end: '' } : x))
    const dates = (Array.isArray(t.dates) ? t.dates : []).slice(0, 60)
        .map((x: Record<string, unknown>) => ({ date: cleanDate(x?.date), ...times([x], 1)[0]! }))
        .filter((x: { date: string }) => x.date)
        .sort((a: { date: string, start: string }, b: { date: string, start: string }) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`))
    const r = (t.repeat && typeof t.repeat === 'object' ? t.repeat : {}) as Record<string, unknown>
    const days = [...new Set((Array.isArray(r.days) ? r.days : []).filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
    const from = cleanDate(r.from)
    let until = cleanDate(r.until)
    if (until && from && until < from) until = ''
    const places = Number.parseInt(String(t.places ?? ''))
    return {
        schedule: t.schedule === 'repeat' ? 'repeat' : 'once',
        dates,
        repeat: {
            days,
            times: times(r.times, 12).filter(x => x.start).sort((a, b) => a.start.localeCompare(b.start)),
            from,
            until,
            skip: [...new Set((Array.isArray(r.skip) ? r.skip : []).map(cleanDate).filter(Boolean))].sort().slice(0, 200)
        },
        category: str(t.category, 40),
        summary: str(t.summary, 400),
        cover: img(t.cover),
        coverAlt: str(t.coverAlt, 200),
        place: str(t.place, 120),
        price: str(t.price, 60),
        who: str(t.who, 80),
        places: places > 0 ? Math.min(places, 10000) : 0,
        featured: t.featured === true
    }
}

/**
 * Every date and time an event runs, oldest first. Repeating events run on their weekdays from `from`
 * (or today) up to `until` (or a year ahead), less skipped days. With `after` ("YYYY-MM-DDTHH:MM"), only
 * dates that haven't finished by then.
 */
export function eventOccurrences(meta: EventMeta, after = ''): EventOccurrence[] {
    const out: EventOccurrence[] = []
    const ended = (o: { date: string, start: string, end: string }) => after && `${o.date}T${o.end || o.start || '23:59'}` <= after
    const push = (date: string, start: string, end: string) => {
        const o = { key: `${date}T${start || '00:00'}`, date, start, end }
        if (!ended(o)) out.push(o)
    }
    if (meta.schedule === 'repeat') {
        const r = meta.repeat
        if (!r.days.length || !r.from) return []
        const today = after ? after.slice(0, 10) : ''
        let day = today && today > r.from ? today : r.from
        const last = r.until || addDays(today || r.from, EVENT_HORIZON_DAYS)
        const slots = r.times.length ? r.times : [{ start: '', end: '' }]
        const skip = new Set(r.skip)
        for (let n = 0; day <= last && n < EVENT_HORIZON_DAYS * 3 && out.length < EVENT_MAX_OCCURRENCES; n++, day = addDays(day, 1)) {
            if (!r.days.includes(weekdayOf(day)) || skip.has(day)) continue
            for (const s of slots) push(day, s.start, s.end)
        }
        return out.slice(0, EVENT_MAX_OCCURRENCES)
    }
    for (const d of meta.dates) push(d.date, d.start, d.end)
    return out
}

/** "Every Tue, Thu and Sat · 9:00am, 10:30am and 12:30pm", "Sat 2 Jan · 10:00am–12:00pm", "3 dates from Sat 2 Jan" */
export function scheduleSummary(meta: EventMeta, thisYear = ''): string {
    const and = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0] ?? '')
    if (meta.schedule === 'repeat') {
        const r = meta.repeat
        if (!r.days.length) return 'Repeating, no days chosen yet'
        const days = r.days.length === 7 ? 'Every day' : `Every ${and(r.days.map(d => DAY_SHORT[d]!))}`
        const times = r.times.length === 1 ? formatTimes(r.times[0]!.start, r.times[0]!.end) : and(r.times.map(x => formatTime(x.start)))
        return times ? `${days} · ${times}` : days
    }
    if (!meta.dates.length) return 'No dates yet'
    if (meta.dates.length === 1) return occurrenceLabel(meta.dates[0]!, thisYear)
    return `${meta.dates.length} dates from ${formatDate(meta.dates[0]!.date, thisYear)}`
}

/** An empty event, as new ones start */
export function blankEventMeta(schedule: 'once' | 'repeat', today: string): EventMeta {
    return cleanEventMeta(schedule === 'repeat'
        ? { schedule, repeat: { days: [], times: [{ start: '10:00', end: '11:00' }], from: today, until: '' } }
        : { schedule, dates: [{ date: addDays(today, 7), start: '10:00', end: '12:00' }] })
}

/** An event's own part of its address: /events/toddler-disco → toddler-disco */
export const eventSlugOf = (path: string) => path.slice(path.lastIndexOf('/') + 1)

// Kept last: Nuxt's auto-import scanner drops exports that follow an exported array literal
/** Block types that show events (they need the site's event dates) */
export const EVENT_BLOCKS = ['eventList', 'eventCards', 'eventFeatured', 'eventCalendar', 'eventTimetable']
