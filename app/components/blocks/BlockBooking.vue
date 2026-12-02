<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, calendar?: string }>()
const integrations = inject<Ref<SiteIntegrations>>('siteIntegrations', ref({}))
const preview = inject<boolean>('blockPreview', false)
// Which booking calendar: the one chosen, or whichever is connected (Calendly first)
const which = computed<'calendly' | 'timely' | ''>(() => {
    const pick = choice('booking', 'calendar', props.calendar)
    const { calendly, timely } = integrations.value
    if (pick === 'calendly') return calendly ? 'calendly' : ''
    if (pick === 'timely') return timely ? 'timely' : ''
    return calendly ? 'calendly' : timely ? 'timely' : ''
})
const src = computed(() => which.value === 'calendly'
    ? `${integrations.value.calendly!.replace(/\/$/, '')}?hide_gdpr_banner=1&embed_type=Inline`
    : which.value === 'timely' ? `https://bookings.gettimely.com/${encodeURIComponent(integrations.value.timely!)}/bb/book` : '')
const name = computed(() => (which.value === 'timely' ? 'Timely' : 'Calendly'))
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" />
            <RichText :text="intro" :full="false" class="blk-muted" />
            <div v-if="preview" class="placeholder">
                {{ which ? `Your ${name} booking calendar shows here.` : 'Connect Calendly or Timely in Integrations to show your booking calendar here.' }}
            </div>
            <iframe v-else-if="src" :src="src" :title="heading || 'Book a time'" loading="lazy" class="cal" />
        </div>
    </section>
</template>

<style scoped>
.cal { border: 0; border-radius: var(--site-card-radius); height: 700px; width: 100%; }
.placeholder { background: var(--site-surface); border: 2px dashed color-mix(in srgb, var(--site-text) 25%, transparent); border-radius: 8px; color: var(--site-muted); padding: 48px 24px; text-align: center; }
</style>
