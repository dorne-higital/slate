<script setup lang="ts">
const props = defineProps<{ which?: string, category?: string, eyebrow?: string, showPlaces?: string, eventButton?: string, emptyText?: string }>()
const { all, today, link, more } = useEventCards(props, 'eventFeatured')
const event = computed(() => {
    const list = all.value
    if (choice('eventFeatured', 'which', props.which) === 'featured') return list.find(e => e.featured) ?? list[0] ?? null
    return list[0] ?? null
})
const places = computed(() => choice('eventFeatured', 'showPlaces', props.showPlaces) === 'show')
/** "Today", "Tomorrow", "In 4 days" */
const when = computed(() => {
    if (!event.value) return ''
    const [a, b] = [today, event.value.date].map(d => Date.UTC(...(d.split('-').map(Number) as [number, number, number])))
    const days = Math.round((b! - a!) / 86400000)
    return days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`
})
const parts = computed(() => (event.value ? dateParts(event.value.date) : null))
const weekday = computed(() => (event.value ? formatDate(event.value.date, '', true).split(' ')[0] : ''))
</script>

<template>
    <section v-if="event && parts" class="blk">
        <div class="blk-inner feat">
            <div class="date">
                <span class="wd">{{ weekday }}</span>
                <span class="big"><b>{{ parts.day }}</b><span>{{ parts.monthLong }} {{ parts.year }}</span></span>
                <span class="when">{{ when }}</span>
            </div>
            <div class="words">
                <span v-if="eyebrow" class="tag">{{ eyebrow }}</span>
                <BlockHeading :heading="event.title" />
                <p v-if="event.summary" class="sum">{{ event.summary }}</p>
                <ul class="facts">
                    <li v-if="formatTimes(event.start, event.end)"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>{{ formatTimes(event.start, event.end) }}</li>
                    <li v-if="event.place"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>{{ event.place }}</li>
                    <li v-if="event.price"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16v10H4z" /><path d="M8 12h8" /></svg>{{ event.price }}</li>
                    <li v-if="event.who"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /></svg>{{ event.who }}</li>
                    <li v-if="places && placesText(event)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10" /></svg>{{ placesText(event) }}</li>
                    <li v-if="more(event)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" /></svg>And {{ more(event) }} more {{ more(event) === 1 ? 'date' : 'dates' }}</li>
                </ul>
                <div v-if="eventButton" class="blk-btns">
                    <component :is="link(event) ? 'a' : 'span'" :href="link(event)" class="blk-btn">{{ eventButton }}</component>
                </div>
            </div>
        </div>
    </section>
    <section v-else-if="emptyText" class="blk">
        <div class="blk-inner"><p class="blk-muted">{{ emptyText }}</p></div>
    </section>
</template>

<style scoped>
.feat { align-items: stretch; display: grid; gap: 48px; grid-template-columns: minmax(min(260px, 100%), 0.8fr) minmax(0, 1.4fr); }
.date { background: var(--site-primary); border-radius: calc(var(--site-card-radius) + 10px); color: var(--site-primary-text); display: flex; flex-direction: column; gap: 24px; justify-content: space-between; min-height: 320px; padding: 36px; }
.wd { font-size: 14px; font-weight: 700; letter-spacing: .08em; opacity: .85; text-transform: uppercase; }
.big { display: flex; flex-direction: column; }
.big b { font-family: var(--site-heading-font); font-size: clamp(96px, 12cqi, 160px); font-weight: var(--site-heading-weight, 800); line-height: .85; }
.big span { font-family: var(--site-heading-font); font-size: clamp(26px, 3cqi, 40px); line-height: 1.1; }
.when { font-size: 17px; opacity: .9; }
.words { align-items: flex-start; display: flex; flex-direction: column; gap: 18px; justify-content: center; min-width: 0; }
.tag { background: color-mix(in srgb, var(--site-accent, var(--site-primary)) 18%, var(--site-bg)); border-radius: 999px; color: var(--site-heading); font-size: 13px; font-weight: 700; letter-spacing: .06em; padding: 6px 12px; text-transform: uppercase; }
.sum { color: var(--site-text); font-size: 18px; line-height: 1.6; margin: 0; max-width: 56ch; }
.facts { display: grid; gap: 12px 28px; grid-template-columns: repeat(2, minmax(0, 1fr)); list-style: none; margin: 0; padding: 0; width: 100%; }
.facts li { align-items: center; color: var(--site-heading); display: flex; font-size: 16px; gap: 10px; }
.facts svg { fill: none; flex: none; height: 20px; stroke: var(--site-primary); stroke-linecap: round; stroke-linejoin: round; stroke-width: 2; width: 20px; }
@container site (max-width: 800px) {
    .feat { gap: 24px; grid-template-columns: minmax(0, 1fr); }
    .date { flex-direction: row; flex-wrap: wrap; align-items: flex-end; min-height: 0; padding: 24px; }
    .big b { font-size: 80px; }
    .facts { grid-template-columns: minmax(0, 1fr); }
}
</style>
