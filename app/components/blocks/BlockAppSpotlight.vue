<script setup lang="ts">
// One app or product: icon, name and store links along the top, three screens on a panel, key points with icons below.
const props = defineProps<{
    iconUrl?: string, heading?: string, text?: string, appStoreUrl?: string, googlePlayUrl?: string, linkLabel?: string, linkUrl?: string,
    frame?: string, panel?: string, imageUrl?: string, imageAlt?: string, image2Url?: string, image2Alt?: string, image3Url?: string, image3Alt?: string,
    items?: { icon?: string, title?: string, text?: string }[]
}>()
const preview = inject<boolean>('blockPreview', false)
const frame = computed(() => choice('appSpotlight', 'frame', props.frame))
const panel = computed(() => choice('appSpotlight', 'panel', props.panel))
// The middle screen is shown bigger; missing screens are left out on the live site and shown as gaps in the editor
const screens = computed(() => [
    { src: props.imageUrl, alt: props.imageAlt, label: 'First screen', side: true },
    { src: props.image2Url, alt: props.image2Alt, label: 'Middle screen', side: false },
    { src: props.image3Url, alt: props.image3Alt, label: 'Last screen', side: true }
].filter(s => s.src || preview))
const points = computed(() => (props.items ?? []).map(p => ({ ...p, path: showcaseIcon(p.icon) })))
const pointCols = computed(() => Math.min(Math.max(points.value.length, 1), 4))
</script>

<template>
    <section class="blk spot">
        <div class="blk-inner">
            <div class="head">
                <div class="who">
                    <img v-if="iconUrl" class="icon" :src="iconUrl" alt="" loading="lazy">
                    <span v-else-if="preview" class="icon empty" aria-hidden="true">Icon</span>
                    <div class="words">
                        <h2 v-if="heading"><MarkText :text="heading" /></h2>
                        <RichText :text="text" :full="false" class="blk-muted" />
                    </div>
                </div>
                <StoreLinks :app-store="appStoreUrl" :google-play="googlePlayUrl" :link-label="linkLabel" :link-url="linkUrl" link-style="button" />
            </div>
            <div v-if="screens.length" class="panel" :class="[`p-${panel}`, `f-${frame}`]">
                <div v-for="(s, i) in screens" :key="i" class="screen" :class="{ side: s.side && screens.length > 1 }">
                    <img v-if="s.src" :src="s.src" :alt="s.alt || ''" loading="lazy">
                    <span v-else class="empty">{{ s.label }}</span>
                </div>
            </div>
            <ul v-if="points.length" class="points" :style="{ '--cols': pointCols }">
                <li v-for="(p, i) in points" :key="i" :class="`t-${i % 4}`">
                    <span class="pi" aria-hidden="true">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path :d="p.path" /></svg>
                    </span>
                    <h3 v-if="p.title">{{ p.title }}</h3>
                    <p v-if="p.text" class="blk-muted">{{ p.text }}</p>
                </li>
            </ul>
        </div>
    </section>
</template>

<style scoped>
.blk-inner { display: flex; flex-direction: column; gap: 48px; }
.head { align-items: flex-end; display: flex; flex-wrap: wrap; gap: 28px 40px; justify-content: space-between; }
.who { align-items: flex-start; display: flex; flex: 1 1 420px; gap: 22px; max-width: 640px; }
.icon { background: #fff; border-radius: 22%; box-shadow: var(--site-shadow, 0 6px 18px rgb(0 0 0 / 10%)); flex: none; height: 88px; object-fit: cover; width: 88px; }
.icon.empty { align-items: center; color: #6b6f80; display: flex; font-size: 12px; justify-content: center; }
.words { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
h2 { margin: 0; }
.words :deep(p) { font-size: 19px; line-height: 1.55; margin: 0; }

/* The panel: phones sit low with their bottoms cut off, the middle one bigger and higher */
.panel { border-radius: max(var(--site-card-radius), 24px); display: flex; gap: 40px; justify-content: center; overflow: hidden; padding: 56px 40px 0; }
.p-soft { background: var(--site-surface); }
.p-accent { background: var(--site-accent); }
.p-none { padding-top: 0; }
.f-phone { align-items: flex-start; height: 560px; box-sizing: border-box; }
.f-phone .screen { background: #15182b; border-radius: 40px 40px 0 0; flex: none; padding: 10px 10px 0; width: 240px; }
.f-phone .screen.side { margin-top: 64px; width: 220px; }
.f-phone .screen img, .f-phone .screen .empty { aspect-ratio: 9 / 19.5; border-radius: 30px 30px 0 0; display: block; object-fit: cover; object-position: top; width: 100%; }
.f-picture { align-items: center; gap: 28px; padding-bottom: 56px; }
.f-picture .screen { flex: 1 1 0; max-width: 360px; }
.f-picture .screen:not(.side) { flex-grow: 1.3; max-width: 460px; }
.f-picture .screen img, .f-picture .screen .empty { aspect-ratio: 4 / 3; border-radius: max(var(--site-card-radius), 18px); box-shadow: var(--site-shadow, 0 18px 40px rgb(0 0 0 / 14%)); display: block; object-fit: cover; object-position: top; width: 100%; }
.empty { align-items: center; background: color-mix(in srgb, var(--site-bg) 70%, #a8dadc); color: #3d4152; display: flex !important; font-size: 13px; justify-content: center; }

.points { display: grid; gap: 28px; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); list-style: none; margin: 0; padding: 0; }
.points li { display: flex; flex-direction: column; gap: 10px; }
.pi { align-items: center; border-radius: 14px; display: flex; height: 48px; justify-content: center; width: 48px; }
.t-0 .pi { background: var(--theme-primary); color: var(--theme-primary-text); }
.t-1 .pi { background: var(--site-accent); color: var(--site-accent-text); }
.t-2 .pi { background: #A8DADC; color: var(--site-dark); }
.t-3 .pi { background: var(--site-dark); color: var(--site-on-dark); }
.sec.bg-dark .t-3 .pi { background: #fff; color: var(--site-dark); }
h3 { color: var(--site-heading); font-family: var(--site-heading-font); font-size: 20px; margin: 0; }
.points p { font-size: 15px; line-height: 1.5; margin: 0; }

@container site (max-width: 900px) {
    .points { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .f-phone { gap: 20px; height: 480px; }
    .f-phone .screen { width: 210px; }
    .f-phone .screen.side { width: 190px; }
}
@container site (max-width: 700px) {
    .blk-inner { gap: 36px; }
    .icon { height: 68px; width: 68px; }
    .words :deep(p) { font-size: 17px; }
    /* Phones: just the middle screen; pictures: one under another */
    .f-phone { height: 440px; padding: 40px 20px 0; }
    .f-phone .screen.side { display: none; }
    .f-picture { flex-direction: column; align-items: center; padding: 28px 20px; gap: 20px; }
    .f-picture .screen { max-width: 100%; width: 100%; }
}
@container site (max-width: 480px) { .points { grid-template-columns: minmax(0, 1fr); } }
</style>
