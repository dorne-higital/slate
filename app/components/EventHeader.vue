<script setup lang="ts">
// Top of every event page: name, when and where, price, places, and a button down to its enquiry form
// (a Form block with the link name "enquire"). Content blocks follow. Finished events say so.
// Used as is on pages without an Event header block, and by that block with its own style and choices.
const props = defineProps<{
    title: string
    info: EventPageInfo
    /** The block's Style setting (not called style, which Vue keeps for CSS) */
    variant?: string
    factsLayout?: string
    showCategory?: string
    showSummary?: string
    showWhen?: string
    showNext?: string
    showWhere?: string
    showPrice?: string
    showWho?: string
    showPlaces?: string
    showBack?: string
    buttonLabel?: string
}>()
const thisYear = ukNow().slice(0, 4)
const meta = computed(() => props.info.meta)
const next = computed(() => props.info.upcoming[0] ?? null)
const open = computed(() => props.info.upcoming.filter(o => o.left !== 0))
const on = (v: string | undefined) => v !== 'hide'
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
const facts = computed(() => [
    on(props.showWhen) && when.value ? { label: 'When', value: when.value } : null,
    on(props.showNext) && meta.value.schedule === 'repeat' && next.value ? { label: 'Next', value: occurrenceLabel(next.value, thisYear) } : null,
    on(props.showWhere) && meta.value.place ? { label: 'Where', value: meta.value.place } : null,
    on(props.showPrice) && meta.value.price ? { label: 'Price', value: meta.value.price } : null,
    on(props.showWho) && meta.value.who ? { label: 'Who it’s for', value: meta.value.who } : null,
    on(props.showPlaces) && placesNote.value ? { label: 'Places', value: placesNote.value } : null
].filter(Boolean) as { label: string, value: string }[])
const button = computed(() => (props.buttonLabel === undefined ? 'Register your interest' : props.buttonLabel.trim()))
// Picture styles need a picture; without one they show the words on their own
const look = computed(() => {
    const s = props.variant || 'split'
    return s !== 'centred' && !meta.value.cover ? 'solo' : s
})
const layout = computed(() => props.factsLayout || 'grid')
</script>

<template>
    <section class="blk eh" :class="`look-${look}`">
        <div v-if="look === 'card'" class="banner">
            <img :src="meta.cover" :alt="meta.coverAlt || ''" fetchpriority="high">
        </div>
        <div v-if="look === 'overlay'" class="bg" aria-hidden="true">
            <img :src="meta.cover" alt="" fetchpriority="high">
        </div>
        <div class="blk-inner">
            <a v-if="on(showBack)" :href="EVENTS_PATH" class="back">← All events</a>
            <div class="grid">
                <div class="words">
                    <p v-if="on(showCategory) && meta.category" class="blk-eyebrow"><EyebrowText :text="meta.category" /></p>
                    <h1><MarkText :text="title" /></h1>
                    <p v-if="on(showSummary) && meta.summary" class="blk-muted lead">{{ meta.summary }}</p>
                    <p v-if="!next" class="done" role="status">This event has finished. Have a look at what else is coming up.</p>
                    <dl v-else-if="look !== 'card' && facts.length" class="facts" :class="`as-${layout}`">
                        <div v-for="f in facts" :key="f.label"><dt>{{ f.label }}</dt><dd>{{ f.value }}</dd></div>
                    </dl>
                    <div v-if="look !== 'card' || !next" class="blk-btns">
                        <a v-if="next && open.length && button" href="#enquire" class="blk-btn">{{ button }}</a>
                        <a v-else-if="!next || !open.length" :href="EVENTS_PATH" class="blk-btn outline">See other events</a>
                    </div>
                </div>
                <div v-if="look === 'split'" class="pic">
                    <img :src="meta.cover" :alt="meta.coverAlt || ''" fetchpriority="high">
                </div>
                <aside v-if="look === 'card' && next" class="card">
                    <dl v-if="facts.length" class="facts" :class="`as-${layout === 'grid' ? 'list' : layout}`">
                        <div v-for="f in facts" :key="f.label"><dt>{{ f.label }}</dt><dd>{{ f.value }}</dd></div>
                    </dl>
                    <a v-if="open.length && button" href="#enquire" class="blk-btn">{{ button }}</a>
                    <a v-else-if="!open.length" :href="EVENTS_PATH" class="blk-btn outline">See other events</a>
                </aside>
            </div>
        </div>
    </section>
</template>

<style scoped>
.eh { position: relative; }
.back { align-self: flex-start; color: var(--site-muted); font-size: 15px; font-weight: 600; text-decoration: none; }
.back:hover { color: var(--site-heading); }
.grid { align-items: center; display: grid; gap: 48px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.words { display: flex; flex-direction: column; gap: 16px; }
h1 { margin: 0; }
.lead { font-size: 19px; line-height: 1.6; margin: 0; }
.done { background: color-mix(in srgb, currentcolor 6%, var(--site-bg)); border-radius: var(--site-card-radius, 12px); color: var(--site-heading); font-weight: 600; margin: 0; padding: 14px 16px; }
.facts { display: grid; gap: 14px 28px; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 4px 0; }
.facts div { border-top: 1px solid color-mix(in srgb, currentcolor 14%, transparent); display: flex; flex-direction: column; gap: 3px; padding-top: 10px; }
.facts dt { color: var(--site-muted); font-size: 13px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.facts dd { color: var(--site-heading); font-size: 17px; font-weight: 600; margin: 0; }
.facts.as-list { gap: 12px; grid-template-columns: minmax(0, 1fr); }
.facts.as-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.facts.as-chips div { align-items: baseline; background: color-mix(in srgb, currentcolor 7%, transparent); border: 0; border-radius: 999px; flex-direction: row; gap: 6px; padding: 7px 14px; }
.facts.as-chips dt { font-size: 12px; }
.facts.as-chips dd { font-size: 15px; }
.pic { aspect-ratio: 4 / 3; border-radius: calc(var(--site-card-radius) + 6px); overflow: hidden; }
.pic img, .banner img, .bg img { display: block; height: 100%; object-fit: cover; width: 100%; }

/* Words only (and picture styles without a picture) */
.look-solo .grid, .look-centred .grid { grid-template-columns: minmax(0, 1fr); max-width: 760px; }
.look-centred .grid { margin: 0 auto; text-align: center; }
.look-centred .back { align-self: center; }
.look-centred .words { align-items: center; }
.look-centred .facts.as-grid, .look-centred .facts.as-list { text-align: left; width: 100%; }
.look-centred .facts.as-chips { justify-content: center; }
.look-centred .blk-btns { justify-content: center; }

/* Words over the picture: light words on a darkened photo, whatever the section background */
.look-overlay { color: #fff; display: flex; flex-direction: column; isolation: isolate; justify-content: center; min-height: clamp(380px, 52vw, 560px); overflow: hidden; }
.look-overlay .blk-inner { width: 100%; }
.look-overlay .bg { inset: 0; position: absolute; z-index: -1; }
.look-overlay .bg::after { background: linear-gradient(90deg, rgb(0 0 0 / .72), rgb(0 0 0 / .35)); content: ''; inset: 0; position: absolute; }
.look-overlay .grid { grid-template-columns: minmax(0, 1fr); max-width: 720px; }
.look-overlay h1, .look-overlay .facts dd, .look-overlay .back, .look-overlay .lead, .look-overlay .facts dt, .look-overlay .blk-eyebrow { color: #fff; }
.look-overlay .lead, .look-overlay .facts dt, .look-overlay .back { opacity: .85; }
.look-overlay .facts div { border-color: rgb(255 255 255 / .3); }
.look-overlay .facts.as-chips div { background: rgb(255 255 255 / .16); }

/* Picture across the top, details in a card */
.banner { aspect-ratio: 16 / 5; margin: 0 auto 32px; max-width: var(--site-width, 1120px); overflow: hidden; padding: 0 var(--site-gutter, 24px); }
.banner img { border-radius: calc(var(--site-card-radius) + 6px); }
.look-card .grid { align-items: start; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); }
.card { background: var(--site-bg); border: 1px solid color-mix(in srgb, currentcolor 12%, transparent); border-radius: calc(var(--site-card-radius) + 4px); box-shadow: 0 10px 30px rgb(0 0 0 / .06); color: var(--site-text); display: flex; flex-direction: column; gap: 18px; padding: 24px; }
.card .blk-btn { text-align: center; }

@container site (max-width: 800px) {
    .grid, .look-card .grid { gap: 24px; grid-template-columns: minmax(0, 1fr); }
    .pic { order: -1; }
    .facts.as-grid { grid-template-columns: minmax(0, 1fr); }
    .banner { aspect-ratio: 16 / 9; margin-bottom: 20px; }
}
</style>
