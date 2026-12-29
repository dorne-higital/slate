<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, category?: string, group?: string, filters?: string, columns?: string, count?: string, showPlaces?: string, eventButton?: string, buttonLabel?: string, buttonUrl?: string }>()
const { cards, thisYear, link, more } = useEventCards(props, 'eventCards')
const places = computed(() => choice('eventCards', 'showPlaces', props.showPlaces) === 'show')
const grouped = computed(() => choice('eventCards', 'group', props.group) === 'event')
const cols = computed(() => choice('eventCards', 'columns', props.columns))

const categories = computed(() => [...new Set(cards.value.map(e => e.category).filter(Boolean))])
const showFilters = computed(() => choice('eventCards', 'filters', props.filters) === 'show' && categories.value.length > 1)
const active = ref('')
const shown = computed(() => {
    const list = active.value ? cards.value.filter(e => e.category === active.value) : cards.value
    const n = Number.parseInt(props.count ?? '')
    return n > 0 ? list.slice(0, n) : list
})
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <div class="top">
                <BlockHeading :eyebrow="eyebrow" :heading="heading" :intro="intro" />
                <a v-if="buttonLabel" class="more" :href="buttonUrl || '#'">{{ buttonLabel }} →</a>
            </div>
            <div v-if="showFilters" class="chips" role="group" aria-label="Filter events">
                <button type="button" :class="{ on: !active }" :aria-pressed="!active" @click="active = ''">All</button>
                <button v-for="c in categories" :key="c" type="button" :class="{ on: active === c }" :aria-pressed="active === c" @click="active = c">{{ c }}</button>
            </div>
            <ul v-if="shown.length" class="grid" :class="`cols-${cols}`">
                <li v-for="(e, i) in shown" :key="e.path + e.key" class="card">
                    <component :is="link(e) ? 'a' : 'span'" :href="link(e)" class="pic" tabindex="-1" aria-hidden="true">
                        <img v-if="e.cover" :src="e.cover" :alt="e.coverAlt" loading="lazy">
                        <span v-else class="ph" :class="`t${(i % 4) + 1}`"><span>{{ e.category || e.title }}</span></span>
                        <span class="badge"><b>{{ dateParts(e.date).day }}</b><small>{{ dateParts(e.date).month }}</small></span>
                    </component>
                    <span class="body">
                        <span v-if="e.category" class="cat">{{ e.category }}</span>
                        <component :is="link(e) ? 'a' : 'span'" :href="link(e)" class="name">{{ e.title }}</component>
                        <span class="meta blk-muted">
                            {{ formatDate(e.date, thisYear) }}<template v-if="formatTimes(e.start, e.end)"> · {{ formatTimes(e.start, e.end) }}</template><template v-if="grouped && more(e)"> · and {{ more(e) }} more {{ more(e) === 1 ? 'date' : 'dates' }}</template>
                        </span>
                        <span v-if="e.summary" class="sum">{{ e.summary }}</span>
                        <span class="foot">
                            <span class="price-wrap">
                                <b v-if="e.price" class="price">{{ e.price }}</b>
                                <span v-if="places && placesText(e)" class="left" :class="{ low: placesLow(e) }">{{ placesText(e) }}</span>
                            </span>
                            <component :is="link(e) ? 'a' : 'span'" v-if="eventButton" :href="link(e)" class="blk-btn small-btn" :aria-label="`${eventButton}: ${e.title}`">{{ eventButton }}</component>
                        </span>
                    </span>
                </li>
            </ul>
            <p v-else class="blk-muted">No events right now. Check back soon.</p>
        </div>
    </section>
</template>

<style scoped>
.top { align-items: flex-end; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; }
.more { color: var(--site-primary); color: var(--site-primary-ink, var(--site-primary)); font-weight: 700; text-decoration: none; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chips button { background: var(--site-bg); border: 1.5px solid color-mix(in srgb, currentcolor 15%, transparent); border-radius: 999px; color: var(--site-heading); cursor: pointer; font: inherit; font-size: 15px; font-weight: 600; min-height: 44px; padding: 8px 18px; }
.chips button.on { background: var(--site-primary); border-color: var(--site-primary); color: var(--site-primary-text); }
.grid { display: grid; gap: 24px; grid-template-columns: repeat(3, minmax(0, 1fr)); list-style: none; margin: 0; padding: 0; }
.grid.cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.grid.cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.card { background: var(--site-bg); border: var(--site-card-border, 1.5px solid color-mix(in srgb, currentcolor 10%, transparent)); border-radius: calc(var(--site-card-radius) + 4px); color: var(--site-heading); display: flex; flex-direction: column; overflow: hidden; }
.pic { aspect-ratio: 16 / 10; background: var(--site-surface); display: block; overflow: hidden; position: relative; }
.pic img { height: 100%; object-fit: cover; width: 100%; }
.ph { align-items: flex-end; background: color-mix(in srgb, var(--site-primary) 16%, var(--site-surface)); display: flex; height: 100%; padding: 18px; box-sizing: border-box; }
.ph.t2 { background: var(--site-tint-2, color-mix(in srgb, var(--site-accent, var(--site-primary)) 18%, var(--site-surface))); }
.ph.t3 { background: var(--site-tint-3, var(--site-surface)); }
.ph.t4 { background: var(--site-tint-4, var(--site-surface)); }
.ph.t1 { background: var(--site-tint-1, color-mix(in srgb, var(--site-primary) 16%, var(--site-surface))); }
.ph span { color: var(--site-heading); font-family: var(--site-heading-font); font-size: 26px; font-weight: var(--site-heading-weight, 800); line-height: 1.05; opacity: .8; }
.badge { align-items: center; background: var(--site-bg); border-radius: 12px; color: var(--site-heading); display: flex; flex-direction: column; left: 14px; min-width: 50px; padding: 7px 10px; position: absolute; top: 14px; }
.badge b { font-family: var(--site-heading-font); font-size: 22px; line-height: 1; }
.badge small { color: var(--site-muted); font-size: 12px; font-weight: 700; letter-spacing: .06em; margin-top: 3px; text-transform: uppercase; }
.body { display: flex; flex: 1; flex-direction: column; gap: 8px; padding: 20px; }
.cat { color: var(--site-primary); color: var(--site-primary-ink, var(--site-primary)); font-size: 13px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.name { color: var(--site-heading); font-size: 20px; font-weight: 700; line-height: 1.25; text-decoration: none; }
a.name:hover { text-decoration: underline; }
.meta { font-size: 15px; }
.sum { color: var(--site-text); font-size: 15px; line-height: 1.55; }
.foot { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; margin-top: auto; padding-top: 8px; }
.price-wrap { display: flex; flex-direction: column; gap: 2px; }
.price { font-size: 18px; }
.left { color: var(--site-muted); font-size: 14px; font-weight: 600; }
.left.low { color: var(--site-heading); }
.small-btn { font-size: 15px; min-height: 44px; padding: 10px 18px; }
@container site (max-width: 900px) { .grid, .grid.cols-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@container site (max-width: 600px) { .grid, .grid.cols-2, .grid.cols-4 { grid-template-columns: minmax(0, 1fr); } }
</style>
