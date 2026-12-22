<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, calendar?: string, button?: string, layout?: string, width?: string, align?: string, height?: string, frame?: string }>()
const integrations = inject<Ref<SiteIntegrations>>('siteIntegrations', ref({}))
const preview = inject<boolean>('blockPreview', false)

type Booking = 'calendly' | 'timely' | 'fresha' | 'treatwell'
const ORDER: Booking[] = ['calendly', 'timely', 'fresha', 'treatwell']
const NAMES: Record<Booking, string> = { calendly: 'Calendly', timely: 'Timely', fresha: 'Fresha', treatwell: 'Treatwell' }

// Which booking tool: the one chosen, or the first connected (Calendly, Timely, Fresha, then Treatwell)
const which = computed<Booking | ''>(() => {
    const pick = choice('booking', 'calendar', props.calendar)
    if (pick !== 'auto') return integrations.value[pick as Booking] ? pick as Booking : ''
    return ORDER.find(k => integrations.value[k]) ?? ''
})
const link = computed(() => (which.value ? integrations.value[which.value] ?? '' : ''))
// Treatwell's widget address can sit in the page; Fresha and Treatwell salon pages refuse to, so they're a button
const framed = computed(() => which.value === 'calendly' || which.value === 'timely'
    || (which.value === 'treatwell' && link.value.startsWith('https://widget.')))
const src = computed(() => {
    if (which.value === 'calendly') return `${link.value.replace(/\/$/, '')}?hide_gdpr_banner=1&embed_type=Inline`
    if (which.value === 'timely') return `https://bookings.gettimely.com/${encodeURIComponent(link.value)}/bb/book`
    return link.value
})
const name = computed(() => (which.value ? NAMES[which.value] : ''))
const label = computed(() => props.button?.trim() || 'Book now')

const layout = computed(() => choice('booking', 'layout', props.layout))
const side = computed(() => layout.value !== 'stacked')
const classes = computed(() => [
    `l-${layout.value}`,
    `w-${choice('booking', 'width', props.width)}`,
    `h-${choice('booking', 'height', props.height)}`,
    `f-${choice('booking', 'frame', props.frame)}`,
    { centre: !side.value && choice('booking', 'align', props.align) === 'centre' }
])
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <div class="bk-wrap"><div class="bk" :class="classes">
                <div v-if="eyebrow || heading || intro" class="words">
                    <BlockHeading :eyebrow="eyebrow" :heading="heading" />
                    <RichText :text="intro" :full="false" class="blk-muted" />
                </div>
                <div class="tool">
                    <div v-if="preview && (!which || framed)" class="placeholder">
                        {{ which ? `Your ${name} booking calendar shows here.` : 'Connect Calendly, Timely, Fresha or Treatwell in Integrations to take bookings here.' }}
                    </div>
                    <iframe v-else-if="framed" :src="src" :title="heading || 'Book a time'" loading="lazy" class="cal" />
                    <p v-else-if="which" class="book">
                        <a class="blk-btn" :href="src" target="_blank" rel="noopener">{{ label }}</a>
                        <span class="via">Books on {{ name }}</span>
                    </p>
                </div>
            </div></div>
        </div>
    </section>
</template>

<style scoped>
.bk-wrap { container-type: inline-size; }
.bk { --cal-h: 700px; display: flex; flex-direction: column; gap: 20px; margin: 0 auto; width: 100%; }
.words { display: flex; flex-direction: column; gap: 20px; }
.bk.w-medium { max-width: 880px; }
.bk.w-narrow { max-width: 640px; }
.bk.h-short { --cal-h: 560px; }
.bk.h-tall { --cal-h: 860px; }
.bk.centre .words { align-items: center; text-align: center; }
.bk.centre .words :deep(.blk-muted) { margin-left: auto; margin-right: auto; }
.bk.centre .words :deep(.blk-head) { align-items: center; }
.bk.centre .book { justify-content: center; margin-inline: auto; }

/* Side by side: the words take about a third, the calendar the rest */
.bk.l-side, .bk.l-sideFlip { align-items: start; column-gap: clamp(28px, 5cqi, 64px); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.8fr); }
.bk.l-sideFlip { grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr); }
.bk.l-sideFlip .tool { grid-column: 1; grid-row: 1; }
.bk.l-sideFlip .words { grid-column: 2; }
.bk.l-side .words, .bk.l-sideFlip .words { position: sticky; top: 96px; }
.bk.l-side .book, .bk.l-sideFlip .book { flex-direction: column; align-items: flex-start; }

.cal { border: 0; display: block; height: var(--cal-h); width: 100%; }
.f-plain .cal { border-radius: var(--site-card-radius); }
.f-card .tool { background: var(--site-surface); border-radius: var(--site-card-radius); box-shadow: 0 1px 2px rgb(0 0 0 / 6%), 0 12px 32px -12px rgb(0 0 0 / 18%); padding: clamp(12px, 2.5cqi, 28px); }
.f-outline .tool { border: 1px solid color-mix(in srgb, var(--site-text) 16%, transparent); border-radius: var(--site-card-radius); padding: clamp(12px, 2.5cqi, 24px); }
.f-card .book, .f-outline .book { margin: 0; }

.placeholder { background: var(--site-surface); border: 2px dashed color-mix(in srgb, var(--site-text) 25%, transparent); border-radius: 8px; color: var(--site-muted); padding: 48px 24px; text-align: center; }
.f-card .placeholder { background: transparent; }
.book { align-items: center; display: flex; flex-wrap: wrap; gap: 10px 16px; }
.via { color: var(--site-muted); font-size: 14px; }

/* Narrow spaces: always stacked, words first */
@container (max-width: 720px) {
    .bk.l-side, .bk.l-sideFlip { display: flex; }
    .bk.l-side .words, .bk.l-sideFlip .words { position: static; }
}
</style>
