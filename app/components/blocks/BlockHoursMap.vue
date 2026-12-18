<script setup lang="ts">
// Opening hours as a table beside a map of the address, both from Settings › Business details.
const props = defineProps<{ eyebrow?: string, heading?: string, map?: string }>()
const business = inject<Ref<BusinessDetails | null>>('siteBusiness', ref(null))
const preview = inject<boolean>('blockPreview', false)
const siteName = inject<Ref<string>>('siteName', ref(''))
const rows = computed(() => hoursRows(business.value?.hours ?? {}))
const where = computed(() => mapPlace('', business.value?.address, siteName.value))
const address = computed(() => where.value.place)
const mapSrc = computed(() => (choice('hoursMap', 'map', props.map) === 'embed' && where.value.query
    ? `https://maps.google.com/maps?q=${encodeURIComponent(where.value.query)}&z=15&output=embed`
    : ''))
</script>

<template>
    <!-- Nothing to show on the live site until there are hours or an address (Settings › Business details) -->
    <section v-if="preview || rows.length || mapSrc || business?.hoursNote" class="blk">
        <div class="blk-inner">
            <div class="two" :class="{ solo: !mapSrc }">
                <div class="hours">
                    <BlockHeading :eyebrow="eyebrow" :heading="heading" />
                    <dl v-if="rows.length" class="table">
                        <div v-for="r in rows" :key="r.days"><dt>{{ r.days }}</dt><dd>{{ r.time }}</dd></div>
                    </dl>
                    <p v-else-if="preview" class="blk-muted">Add your opening hours in Settings › Business details and they show here.</p>
                    <p v-if="business?.hoursNote" class="note blk-muted">{{ business.hoursNote }}</p>
                </div>
                <iframe v-if="mapSrc" class="map" :src="mapSrc" :title="`Map of ${address}`" loading="lazy" referrerpolicy="no-referrer-when-downgrade" />
            </div>
        </div>
    </section>
</template>

<style scoped>
.two { align-items: start; display: grid; gap: 40px 56px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
/* No map: the hours sit in the middle, with the heading and note centred above and below the table */
.two.solo { grid-template-columns: minmax(0, 560px); justify-content: center; }
.solo .hours { text-align: center; }
.solo .table { text-align: left; }
.hours { display: flex; flex-direction: column; gap: 20px; }
.table { display: flex; flex-direction: column; margin: 0; }
.table div { border-bottom: 1px solid color-mix(in srgb, currentcolor 10%, transparent); display: flex; font-size: 16px; gap: 16px; justify-content: space-between; padding: 10px 0; }
.table dt { color: var(--site-heading); }
.table dd { margin: 0; text-align: right; }
.note { font-size: 14px; }
.map { aspect-ratio: 16 / 10; border: 0; border-radius: var(--site-card-radius); display: block; width: 100%; }
@container site (max-width: 800px) { .two { grid-template-columns: minmax(0, 1fr); } }
</style>
