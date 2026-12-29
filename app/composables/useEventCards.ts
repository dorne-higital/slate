/**
 * The event dates an event block shows: the site's published events (provided by the page as siteEvents),
 * only one category if the block asks, and repeating events once (with their next date) or once per date.
 * In the editor, a site with no events yet sees a few sample ones so the block can be designed.
 */
export function useEventCards(props: { category?: string, group?: string }, type: string) {
    const all = inject<Ref<EventCard[]>>('siteEvents', ref([]))
    const preview = inject<boolean>('blockPreview', false)
    const today = ukNow().slice(0, 10)
    const thisYear = today.slice(0, 4)

    const source = computed(() => (all.value.length ? all.value : preview ? sampleEvents(today) : []))
    const inCategory = computed(() => {
        const c = (props.category ?? '').trim().toLowerCase()
        return c ? source.value.filter(e => e.category.toLowerCase() === c) : source.value
    })
    /** How many more dates each event has after the one shown (for "+ 11 more dates") */
    const moreDates = computed(() => {
        const n = new Map<string, number>()
        for (const e of inCategory.value) n.set(e.path, (n.get(e.path) ?? 0) + 1)
        return n
    })
    const cards = computed(() => {
        if (choice(type, 'group', props.group) !== 'event') return inCategory.value
        const seen = new Set<string>()
        return inCategory.value.filter(e => (seen.has(e.path) ? false : (seen.add(e.path), true)))
    })
    // Links pick the date on the event page's enquiry form
    const link = (e: EventCard) => (preview ? undefined : `${e.path}?date=${e.key}`)
    const more = (e: EventCard) => Math.max(0, (moreDates.value.get(e.path) ?? 1) - 1)
    return { cards, all: inCategory, preview, today, thisYear, link, more }
}

/** "6 places left", "1 place left", "Full", or '' when there's no limit */
export function placesText(e: { left: number | null }): string {
    if (e.left === null) return ''
    if (e.left === 0) return 'Full'
    return `${e.left} ${e.left === 1 ? 'place' : 'places'} left`
}

/** Few places left: worth a warmer colour */
export const placesLow = (e: { left: number | null, places: number }) => e.left !== null && e.left > 0 && e.left <= Math.max(2, Math.ceil(e.places * 0.25))

/** Made-up events for an empty site's editor preview, starting from today */
function sampleEvents(today: string): EventCard[] {
    const base = { path: '#', summary: 'Add events in Events and they show here.', cover: '', coverAlt: '', place: 'Main room', who: '', featured: false }
    const mk = (days: number, start: string, end: string, title: string, category: string, price: string, places: number, left: number | null, featured = false): EventCard => {
        const date = addDays(today, days)
        return { ...base, key: `${date}T${start}`, date, start, end, title, category, price, places, left, featured, path: `#${title}` }
    }
    return [
        mk(2, '09:30', '10:30', 'Your first event', 'Classes', '£6', 10, 6),
        mk(4, '10:00', '12:00', 'Another event', 'Special events', '£8', 20, 2, true),
        mk(9, '09:30', '10:30', 'Your first event', 'Classes', '£6', 10, 0),
        mk(11, '18:00', '20:00', 'An evening one', 'Special events', 'Free', 0, null),
        mk(16, '09:30', '10:30', 'Your first event', 'Classes', '£6', 10, 10)
    ]
}
