<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, category?: string, group?: string, count?: string, showPlaces?: string, eventButton?: string, buttonLabel?: string, buttonUrl?: string }>()
const { cards, thisYear, link, more } = useEventCards(props, 'eventList')
const shown = computed(() => {
    const n = Number.parseInt(props.count ?? '')
    return n > 0 ? cards.value.slice(0, n) : cards.value
})
const places = computed(() => choice('eventList', 'showPlaces', props.showPlaces) === 'show')
const grouped = computed(() => choice('eventList', 'group', props.group) === 'event')
const meta = (e: EventCard) => [
    formatDate(e.date, thisYear) + (formatTimes(e.start, e.end) ? ` · ${formatTimes(e.start, e.end)}` : ''),
    e.place,
    e.who
].filter(Boolean).join(' · ')
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <div class="top">
                <BlockHeading :eyebrow="eyebrow" :heading="heading" :intro="intro" />
                <a v-if="buttonLabel" class="more" :href="buttonUrl || '#'">{{ buttonLabel }} →</a>
            </div>
            <ul v-if="shown.length" class="list">
                <li v-for="e in shown" :key="e.path + e.key" class="row">
                    <span class="badge" aria-hidden="true">
                        <b>{{ dateParts(e.date).day }}</b>
                        <small>{{ dateParts(e.date).month }}</small>
                    </span>
                    <span class="words">
                        <component :is="link(e) ? 'a' : 'span'" :href="link(e)" class="name">{{ e.title }}</component>
                        <span class="meta blk-muted">{{ meta(e) }}<template v-if="grouped && more(e)"> · and {{ more(e) }} more {{ more(e) === 1 ? 'date' : 'dates' }}</template></span>
                    </span>
                    <span v-if="places && placesText(e)" class="chip" :class="{ low: placesLow(e), full: e.left === 0 }">{{ placesText(e) }}</span>
                    <span v-if="e.price" class="price">{{ e.price }}</span>
                    <component :is="link(e) ? 'a' : 'span'" v-if="eventButton" :href="link(e)" class="blk-btn small-btn" :class="{ outline: e.left === 0 }" :aria-label="`${eventButton}: ${e.title}, ${formatDate(e.date, thisYear, true)}`">{{ eventButton }}</component>
                </li>
            </ul>
            <p v-else class="blk-muted">No events right now. Check back soon.</p>
        </div>
    </section>
</template>

<style scoped>
.top { align-items: flex-end; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; }
.more { color: var(--site-primary); color: var(--site-primary-ink, var(--site-primary)); font-weight: 700; text-decoration: none; }
.list { border-top: 1px solid color-mix(in srgb, currentcolor 14%, transparent); list-style: none; margin: 0; padding: 0; }
.row { align-items: center; border-bottom: 1px solid color-mix(in srgb, currentcolor 14%, transparent); display: flex; gap: 22px; padding: 16px 0; }
.badge { align-items: center; background: color-mix(in srgb, var(--site-primary) 12%, var(--site-bg)); border-radius: var(--site-card-radius, 14px); color: var(--site-heading); display: flex; flex: none; flex-direction: column; height: 68px; justify-content: center; width: 68px; }
.badge b { font-family: var(--site-heading-font); font-size: 26px; line-height: 1; }
.badge small { color: var(--site-primary); color: var(--site-primary-ink, var(--site-primary)); font-size: 12px; font-weight: 700; letter-spacing: .06em; margin-top: 4px; text-transform: uppercase; }
.words { display: flex; flex: 1; flex-direction: column; gap: 4px; min-width: 0; }
.name { color: var(--site-heading); font-size: 19px; font-weight: 700; text-decoration: none; }
a.name:hover { text-decoration: underline; }
.meta { font-size: 15px; }
.chip { background: color-mix(in srgb, var(--site-primary) 12%, var(--site-bg)); border-radius: 999px; color: var(--site-heading); flex: none; font-size: 14px; font-weight: 600; padding: 5px 12px; }
.chip.low { background: color-mix(in srgb, #E8A317 22%, var(--site-bg)); }
.chip.full { background: color-mix(in srgb, currentcolor 10%, var(--site-bg)); }
.price { color: var(--site-heading); flex: none; font-size: 18px; font-weight: 700; min-width: 56px; text-align: right; }
.small-btn { flex: none; font-size: 15px; min-height: 44px; padding: 10px 18px; }
@container site (max-width: 720px) {
    .row { align-items: flex-start; flex-wrap: wrap; gap: 12px 16px; }
    .badge { height: 56px; width: 56px; }
    .words { flex-basis: calc(100% - 72px); }
    .chip { margin-left: 72px; }
    .price { min-width: 0; text-align: left; }
    .small-btn { margin-left: auto; }
}
</style>
