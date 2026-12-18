<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, email?: string, phone?: string, address?: string, hours?: string, map?: string }>()
const lines = (s?: string) => (s ?? '').split('\n').map(l => l.trim()).filter(Boolean)
// Anything left empty here comes from Settings › Business details
const business = inject<Ref<BusinessDetails | null>>('siteBusiness', ref(null))
const email = computed(() => props.email || business.value?.email || '')
const phone = computed(() => props.phone || business.value?.phone || '')
const address = computed(() => props.address || business.value?.address || '')
const hours = computed(() => (props.hours ? lines(props.hours) : [...hoursLines(business.value?.hours ?? {}), ...(business.value?.hoursNote ? [business.value.hoursNote] : [])]))
// OpenStreetMap: no API key, no tracking cookies. Search link + embedded map of the area.
const mapUrl = computed(() => address.value && choice('contact', 'map', props.map) === 'show'
    ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(lines(address.value).join(', '))}`
    : '')
const tel = computed(() => phone.value.replace(/[^\d+]/g, ''))
const preview = inject<boolean>('blockPreview', false)
</script>

<template>
    <!-- On the live site, only once there's something to show (here or in Settings › Business details) -->
    <section v-if="preview || email || phone || address || hours.length" class="blk">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" />
            <div class="grid">
                <dl class="info">
                    <div v-if="email"><dt>Email</dt><dd><a :href="`mailto:${email}`">{{ email }}</a></dd></div>
                    <div v-if="phone"><dt>Phone</dt><dd><a :href="`tel:${tel}`">{{ phone }}</a></dd></div>
                    <div v-if="address"><dt>Address</dt><dd><span v-for="(l, i) in lines(address)" :key="i" class="line">{{ l }}</span></dd></div>
                    <div v-if="hours.length"><dt>Opening hours</dt><dd><span v-for="(l, i) in hours" :key="i" class="line">{{ l }}</span></dd></div>
                </dl>
                <a v-if="mapUrl" :href="mapUrl" target="_blank" rel="noopener" class="map">
                    <span class="pin" aria-hidden="true">📍</span>
                    <b>See us on a map</b>
                    <span class="blk-muted">{{ lines(address).join(', ') }}</span>
                </a>
            </div>
        </div>
    </section>
</template>

<style scoped>
.grid { display: grid; gap: 40px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.info { display: flex; flex-direction: column; gap: 20px; margin: 0; }
dt { color: var(--site-muted); font-size: 14px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
dd { color: var(--site-heading); font-size: 18px; margin: 4px 0 0; }
dd a { color: inherit; }
.line { display: block; }
.map { align-items: center; background: var(--site-surface); border-radius: var(--site-card-radius); color: var(--site-heading); display: flex; flex-direction: column; gap: 8px; justify-content: center; min-height: 220px; padding: 24px; text-align: center; text-decoration: none; }
.pin { font-size: 40px; }
@container site (max-width: 760px) { .grid { grid-template-columns: minmax(0, 1fr); } }
</style>
