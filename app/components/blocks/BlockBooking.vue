<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, calendar?: string, button?: string }>()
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
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" />
            <RichText :text="intro" :full="false" class="blk-muted" />
            <div v-if="preview && (!which || framed)" class="placeholder">
                {{ which ? `Your ${name} booking calendar shows here.` : 'Connect Calendly, Timely, Fresha or Treatwell in Integrations to take bookings here.' }}
            </div>
            <iframe v-else-if="framed" :src="src" :title="heading || 'Book a time'" loading="lazy" class="cal" />
            <p v-else-if="which" class="book">
                <a class="blk-btn" :href="src" target="_blank" rel="noopener">{{ label }}</a>
                <span class="via">Books on {{ name }}</span>
            </p>
        </div>
    </section>
</template>

<style scoped>
.cal { border: 0; border-radius: var(--site-card-radius); height: 700px; width: 100%; }
.placeholder { background: var(--site-surface); border: 2px dashed color-mix(in srgb, var(--site-text) 25%, transparent); border-radius: 8px; color: var(--site-muted); padding: 48px 24px; text-align: center; }
.book { align-items: center; display: flex; flex-wrap: wrap; gap: 10px 16px; }
.via { color: var(--site-muted); font-size: 14px; }
</style>
