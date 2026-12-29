<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, category?: string, emptyDays?: string, showPlaces?: string }>()
const { all, today, link } = useEventCards(props, 'eventTimetable')
const places = computed(() => choice('eventTimetable', 'showPlaces', props.showPlaces) === 'show')
const hideEmpty = computed(() => choice('eventTimetable', 'emptyDays', props.emptyDays) === 'hide')

// The week shown starts on a Monday; it opens on the week of the next event
const monday = (d: string) => addDays(d, -weekdayOf(d))
const thisWeek = monday(today)
const week = ref(monday(all.value[0]?.date && all.value[0].date > today ? all.value[0].date : today))
const lastWeek = computed(() => monday(all.value.at(-1)?.date ?? today))
const go = (d: number) => { week.value = addDays(week.value, d * 7) }
const range = computed(() => {
    const a = dateParts(week.value)
    const b = dateParts(addDays(week.value, 6))
    return a.month === b.month ? `${a.day}–${b.day} ${b.monthLong}` : `${a.day} ${a.month} – ${b.day} ${b.month}`
})
const days = computed(() => Array.from({ length: 7 }, (_, i) => {
    const date = addDays(week.value, i)
    const p = dateParts(date)
    return { date, name: p.weekday, n: p.day, items: all.value.filter(e => e.date === date), past: date < today }
}).filter(d => !hideEmpty.value || d.items.length))
const short = (e: EventCard) => (e.left === null ? '' : e.left === 0 ? 'Full' : `${e.left} left`)
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <div class="top">
                <BlockHeading :eyebrow="eyebrow" :heading="heading" :intro="intro" />
                <div class="weeks">
                    <button type="button" class="nav" aria-label="Previous week" :disabled="week <= thisWeek" @click="go(-1)">‹</button>
                    <span class="range" aria-live="polite">{{ range }}</span>
                    <button type="button" class="nav" aria-label="Next week" :disabled="week >= lastWeek" @click="go(1)">›</button>
                </div>
            </div>
            <div v-if="all.length" class="tt" :style="{ '--days': days.length || 1 }">
                <div v-for="d in days" :key="d.date" class="col" :class="{ past: d.past }">
                    <h3 class="dh" :class="{ has: d.items.length }"><small>{{ d.name }}</small><b>{{ d.n }}</b></h3>
                    <p v-if="!d.items.length" class="closed blk-muted">Nothing on</p>
                    <ul v-else class="slots">
                        <li v-for="e in d.items" :key="e.path + e.key">
                            <component :is="link(e) ? 'a' : 'span'" :href="link(e)" class="slot" :class="{ full: e.left === 0 }">
                                <b>{{ formatTime(e.start) || 'All day' }}</b>
                                <span class="t">{{ e.title }}</span>
                                <span v-if="places && short(e)" class="l">{{ short(e) }}</span>
                            </component>
                        </li>
                    </ul>
                </div>
            </div>
            <p v-if="!all.length" class="blk-muted">No events right now. Check back soon.</p>
        </div>
    </section>
</template>

<style scoped>
.top { align-items: flex-end; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; }
.weeks { align-items: center; display: flex; gap: 10px; }
.range { color: var(--site-heading); font-size: 17px; font-weight: 600; min-width: 130px; text-align: center; }
.nav { background: var(--site-bg); border: 1.5px solid color-mix(in srgb, currentcolor 15%, transparent); border-radius: var(--site-radius); color: var(--site-heading); cursor: pointer; font-size: 20px; height: 44px; width: 44px; }
.nav:disabled { cursor: default; opacity: .35; }
.tt { display: grid; gap: 12px; grid-template-columns: repeat(var(--days), minmax(0, 1fr)); }
.col { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.col.past { opacity: .55; }
.dh { border-bottom: 2px solid color-mix(in srgb, currentcolor 14%, transparent); color: var(--site-heading); display: flex; flex-direction: column; gap: 2px; margin: 0; padding: 8px 0 10px; }
.dh.has { border-color: var(--site-primary); }
.dh small { color: var(--site-muted); font-size: 13px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.dh b { font-family: var(--site-heading-font); font-size: 26px; line-height: 1; }
.closed { font-size: 14px; margin: 6px 0 0; }
.slots { display: flex; flex-direction: column; gap: 8px; list-style: none; margin: 0; padding: 0; }
.slot { background: color-mix(in srgb, var(--site-primary) 8%, var(--site-bg)); border: 1px solid color-mix(in srgb, var(--site-primary) 22%, transparent); border-radius: 12px; color: var(--site-heading); display: flex; flex-direction: column; gap: 3px; padding: 10px 12px; text-decoration: none; }
a.slot:hover { border-color: var(--site-primary); }
.slot.full { background: color-mix(in srgb, currentcolor 5%, var(--site-bg)); border-color: color-mix(in srgb, currentcolor 12%, transparent); }
.slot b { font-size: 15px; }
.slot .t { font-size: 14px; }
.slot .l { color: var(--site-muted); font-size: 13px; font-weight: 600; }
@container site (max-width: 800px) {
    .tt { grid-template-columns: minmax(0, 1fr); }
    .col.past { display: none; }
    .dh { align-items: baseline; flex-direction: row; gap: 10px; }
    .slots { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
}
</style>
