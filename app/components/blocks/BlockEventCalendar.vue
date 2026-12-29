<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, category?: string, showPlaces?: string, eventButton?: string }>()
const { all, today, thisYear, link } = useEventCards(props, 'eventCalendar')
const places = computed(() => choice('eventCalendar', 'showPlaces', props.showPlaces) === 'show')

const byDay = computed(() => {
    const m = new Map<string, EventCard[]>()
    for (const e of all.value) m.set(e.date, [...(m.get(e.date) ?? []), e])
    return m
})
// The month shown ("YYYY-MM"), and the day picked in it
const picked = ref(all.value[0]?.date ?? today)
const month = ref(picked.value.slice(0, 7))
const firstMonth = today.slice(0, 7)
const lastMonth = computed(() => all.value.at(-1)?.date.slice(0, 7) ?? firstMonth)
function go(d: number) {
    const [y, m] = month.value.split('-').map(Number) as [number, number]
    const next = new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 7)
    month.value = next
    // Pick the first day with something on in the new month, else its first day
    const first = all.value.find(e => e.date.startsWith(next))
    picked.value = first?.date ?? (next === firstMonth ? today : `${next}-01`)
}
const title = computed(() => {
    const p = dateParts(`${month.value}-01`)
    return `${p.monthLong} ${p.year}`
})
const cells = computed(() => {
    const first = `${month.value}-01`
    const blanks = weekdayOf(first)
    const out: ({ date: string, n: number, count: number, past: boolean } | null)[] = Array.from({ length: blanks }, () => null)
    for (let d = first; d.startsWith(month.value); d = addDays(d, 1)) {
        out.push({ date: d, n: Number(d.slice(8)), count: byDay.value.get(d)?.length ?? 0, past: d < today })
    }
    return out
})
const dayEvents = computed(() => byDay.value.get(picked.value) ?? [])
const dayLabel = computed(() => formatDate(picked.value, thisYear, true))
const label = (c: { date: string, count: number }) => `${formatDate(c.date, thisYear, true)}: ${c.count ? `${c.count} ${c.count === 1 ? 'event' : 'events'}` : 'nothing on'}`
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" :intro="intro" />
            <p v-if="!all.length" class="blk-muted">No events right now. Check back soon.</p>
            <div v-else class="cal-wrap">
                <div class="cal">
                    <div class="cal-top">
                        <button type="button" class="nav" aria-label="Previous month" :disabled="month <= firstMonth" @click="go(-1)">‹</button>
                        <h3 class="month" aria-live="polite">{{ title }}</h3>
                        <button type="button" class="nav" aria-label="Next month" :disabled="month >= lastMonth" @click="go(1)">›</button>
                    </div>
                    <div class="days" aria-hidden="true"><span v-for="d in ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']" :key="d">{{ d }}</span></div>
                    <div class="grid">
                        <template v-for="(c, i) in cells" :key="i">
                            <span v-if="!c" />
                            <button
                                v-else type="button" class="day" :class="{ on: c.date === picked, has: c.count, past: c.past }"
                                :aria-pressed="c.date === picked" :aria-label="label(c)" @click="picked = c.date"
                            >
                                {{ c.n }}
                                <span class="dots" aria-hidden="true"><i v-for="k in Math.min(c.count, 3)" :key="k" /></span>
                            </button>
                        </template>
                    </div>
                </div>
                <div class="day-list">
                    <h3 class="day-h">{{ dayLabel }}</h3>
                    <p v-if="!dayEvents.length" class="blk-muted">Nothing on this day. Pick a day with a dot to see what’s on.</p>
                    <ul v-else class="evs">
                        <li v-for="e in dayEvents" :key="e.path + e.key" class="ev">
                            <span class="ev-words">
                                <component :is="link(e) ? 'a' : 'span'" :href="link(e)" class="ev-name">{{ e.title }}</component>
                                <span class="blk-muted ev-meta">{{ [formatTimes(e.start, e.end), e.price, places ? placesText(e) : ''].filter(Boolean).join(' · ') }}</span>
                            </span>
                            <component :is="link(e) ? 'a' : 'span'" v-if="eventButton" :href="link(e)" class="blk-btn small-btn" :aria-label="`${eventButton}: ${e.title}`">{{ eventButton }}</component>
                        </li>
                    </ul>
                </div>
            </div>
        </div>
    </section>
</template>

<style scoped>
.cal-wrap { align-items: flex-start; display: grid; gap: 40px; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); }
.cal { background: var(--site-bg); border: var(--site-card-border, 1.5px solid color-mix(in srgb, currentcolor 10%, transparent)); border-radius: calc(var(--site-card-radius) + 6px); display: flex; flex-direction: column; gap: 10px; padding: 22px; }
.cal-top { align-items: center; display: flex; justify-content: space-between; }
.month { color: var(--site-heading); font-family: var(--site-heading-font); font-size: 22px; margin: 0; }
.nav { background: var(--site-bg); border: 1.5px solid color-mix(in srgb, currentcolor 15%, transparent); border-radius: var(--site-radius); color: var(--site-heading); cursor: pointer; font-size: 20px; height: 44px; width: 44px; }
.nav:disabled { cursor: default; opacity: .35; }
.days, .grid { display: grid; gap: 6px; grid-template-columns: repeat(7, minmax(0, 1fr)); }
.days span { color: var(--site-muted); font-size: 12px; font-weight: 700; letter-spacing: .05em; text-align: center; text-transform: uppercase; }
.day { align-items: center; background: var(--site-bg); border: 1px solid color-mix(in srgb, currentcolor 8%, transparent); border-radius: 10px; color: var(--site-muted); cursor: pointer; display: flex; flex-direction: column; font: inherit; font-size: 16px; font-weight: 600; gap: 5px; height: 60px; justify-content: center; }
.day.has { background: color-mix(in srgb, var(--site-primary) 8%, var(--site-bg)); color: var(--site-heading); }
.day.past { opacity: .55; }
.day.on { background: var(--site-primary); border-color: var(--site-primary); color: var(--site-primary-text); opacity: 1; }
.day:focus-visible { outline: 2px solid var(--site-heading); outline-offset: 2px; }
.dots { display: flex; gap: 3px; height: 6px; }
.dots i { background: var(--site-primary); border-radius: 3px; height: 6px; width: 6px; }
.day.on .dots i { background: var(--site-primary-text); }
.day-list { display: flex; flex-direction: column; gap: 14px; }
.day-h { color: var(--site-heading); font-family: var(--site-heading-font); font-size: 22px; margin: 0; }
.evs { display: flex; flex-direction: column; gap: 10px; list-style: none; margin: 0; padding: 0; }
.ev { align-items: center; background: var(--site-bg); border: var(--site-card-border, 1.5px solid color-mix(in srgb, currentcolor 10%, transparent)); border-radius: var(--site-card-radius, 12px); display: flex; gap: 14px; padding: 14px 16px; }
.ev-words { display: flex; flex: 1; flex-direction: column; gap: 3px; min-width: 0; }
.ev-name { color: var(--site-heading); font-size: 17px; font-weight: 700; text-decoration: none; }
a.ev-name:hover { text-decoration: underline; }
.ev-meta { font-size: 14px; }
.small-btn { flex: none; font-size: 15px; min-height: 44px; padding: 10px 16px; }
@container site (max-width: 800px) {
    .cal-wrap { gap: 24px; grid-template-columns: minmax(0, 1fr); }
    .cal { padding: 14px; }
    .day { font-size: 14px; height: 46px; }
}
</style>
