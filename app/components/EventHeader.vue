<script setup lang="ts">
// Top of every event page: name, when and where, price, places, and a button down to its enquiry form
// (a Form block with the link name "enquire"). Content blocks follow. Finished events say so.
const props = defineProps<{ title: string, info: EventPageInfo }>()
const thisYear = ukNow().slice(0, 4)
const meta = computed(() => props.info.meta)
const next = computed(() => props.info.upcoming[0] ?? null)
const open = computed(() => props.info.upcoming.filter(o => o.left !== 0))
const when = computed(() => {
    if (!next.value) return ''
    if (meta.value.schedule === 'repeat') return scheduleSummary(meta.value, thisYear)
    return props.info.upcoming.length === 1 ? occurrenceLabel(next.value, thisYear) : props.info.upcoming.slice(0, 4).map(o => occurrenceLabel(o, thisYear)).join(', ') + (props.info.upcoming.length > 4 ? ` and ${props.info.upcoming.length - 4} more` : '')
})
const placesNote = computed(() => {
    if (!meta.value.places || !next.value) return ''
    if (!open.value.length) return 'Fully booked'
    if (props.info.upcoming.length === 1) return placesText(next.value)
    return `${meta.value.places} places on each date`
})
</script>

<template>
    <section class="blk eh">
        <div class="blk-inner">
            <a :href="EVENTS_PATH" class="back">← All events</a>
            <div class="grid" :class="{ solo: !meta.cover }">
                <div class="words">
                    <p v-if="meta.category" class="blk-eyebrow"><EyebrowText :text="meta.category" /></p>
                    <h1><MarkText :text="title" /></h1>
                    <p v-if="meta.summary" class="blk-muted lead">{{ meta.summary }}</p>
                    <p v-if="!next" class="done" role="status">This event has finished. Have a look at what else is coming up.</p>
                    <dl v-else class="facts">
                        <div><dt>When</dt><dd>{{ when }}</dd></div>
                        <div v-if="meta.schedule === 'repeat'"><dt>Next</dt><dd>{{ occurrenceLabel(next, thisYear) }}</dd></div>
                        <div v-if="meta.place"><dt>Where</dt><dd>{{ meta.place }}</dd></div>
                        <div v-if="meta.price"><dt>Price</dt><dd>{{ meta.price }}</dd></div>
                        <div v-if="meta.who"><dt>Who it’s for</dt><dd>{{ meta.who }}</dd></div>
                        <div v-if="placesNote"><dt>Places</dt><dd>{{ placesNote }}</dd></div>
                    </dl>
                    <div class="blk-btns">
                        <a v-if="next && open.length" href="#enquire" class="blk-btn">Register your interest</a>
                        <a v-else :href="EVENTS_PATH" class="blk-btn outline">See other events</a>
                    </div>
                </div>
                <div v-if="meta.cover" class="pic">
                    <img :src="meta.cover" :alt="meta.coverAlt || ''" fetchpriority="high">
                </div>
            </div>
        </div>
    </section>
</template>

<style scoped>
.back { color: var(--site-muted); font-size: 15px; font-weight: 600; text-decoration: none; }
.back:hover { color: var(--site-heading); }
.grid { align-items: center; display: grid; gap: 48px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.grid.solo { grid-template-columns: minmax(0, 1fr); max-width: 760px; }
.words { display: flex; flex-direction: column; gap: 16px; }
h1 { margin: 0; }
.lead { font-size: 19px; line-height: 1.6; margin: 0; }
.done { background: color-mix(in srgb, currentcolor 6%, var(--site-bg)); border-radius: var(--site-card-radius, 12px); color: var(--site-heading); font-weight: 600; margin: 0; padding: 14px 16px; }
.facts { display: grid; gap: 14px 28px; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 4px 0; }
.facts div { border-top: 1px solid color-mix(in srgb, currentcolor 14%, transparent); display: flex; flex-direction: column; gap: 3px; padding-top: 10px; }
.facts dt { color: var(--site-muted); font-size: 13px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.facts dd { color: var(--site-heading); font-size: 17px; font-weight: 600; margin: 0; }
.pic { aspect-ratio: 4 / 3; border-radius: calc(var(--site-card-radius) + 6px); overflow: hidden; }
.pic img { display: block; height: 100%; object-fit: cover; width: 100%; }
@container site (max-width: 800px) {
    .grid { gap: 24px; grid-template-columns: minmax(0, 1fr); }
    .pic { order: -1; }
    .facts { grid-template-columns: minmax(0, 1fr); }
}
</style>
