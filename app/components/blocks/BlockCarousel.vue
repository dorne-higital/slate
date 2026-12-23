<script setup lang="ts">
// Pictures in a row that scrolls sideways: swipe on phones, arrows and dots on computers.
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, frame?: string, size?: string, buttonLabel?: string, buttonUrl?: string, items?: { imageUrl?: string, imageAlt?: string, title?: string, text?: string, url?: string }[] }>()
const frame = computed(() => choice('carousel', 'frame', props.frame))
// A set number in a row (2 to 6) shows square photos; 'small' was the first version of this, kept working as 6
const perRow = computed(() => {
    const n = Number(choice('carousel', 'size', props.size === 'small' ? '6' : props.size))
    return Number.isFinite(n) ? n : 0
})
// No heading, words or button: the arrows sit under the pictures, level with the dots
const bare = computed(() => !props.eyebrow && !props.heading && !props.intro && !props.buttonLabel)
const list = computed(() => props.items ?? [])
// Links don't go anywhere in the editor preview, so a click there still selects the block
const preview = inject<boolean>('blockPreview', false)
const href = (url?: string) => (preview || !url ? undefined : safeUrl(url) || undefined)
const external = (url?: string) => !!url && /^https?:\/\//i.test(url)
const track = ref<HTMLElement | null>(null)
const current = ref(0)
const uid = useId()

// The track runs out to the section's edges, padded so the first picture lines up with the heading
function pad() {
    return track.value ? parseFloat(getComputedStyle(track.value).paddingLeft) || 0 : 0
}
function slides() {
    return track.value ? [...track.value.children] as HTMLElement[] : []
}
function go(i: number) {
    const all = slides()
    const target = all[Math.max(0, Math.min(i, all.length - 1))]
    if (!track.value || !target) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    track.value.scrollTo({ left: target.offsetLeft - track.value.offsetLeft - pad(), behavior: reduce ? 'auto' : 'smooth' })
}
function onScroll() {
    const t = track.value
    if (!t) return
    const all = slides()
    const p = pad()
    const off = (s: HTMLElement) => Math.abs(s.offsetLeft - t.offsetLeft - p - t.scrollLeft)
    let best = 0
    all.forEach((s, i) => {
        if (off(s) < off(all[best]!)) best = i
    })
    current.value = best
}
const atEnd = ref(false)
function update() {
    onScroll()
    const t = track.value
    atEnd.value = !!t && t.scrollLeft + t.clientWidth >= t.scrollWidth - 4
}
</script>

<template>
    <section class="blk carousel" :class="[`f-${frame}`, { rows: perRow, bare }]" :style="perRow ? { '--per-row': perRow } : undefined">
        <div class="blk-inner">
            <div class="head">
                <div class="blk-head">
                    <p v-if="eyebrow" class="blk-eyebrow"><EyebrowText :text="eyebrow" /></p>
                    <h2 v-if="heading"><MarkText :text="heading" /></h2>
                    <RichText :text="intro" :full="false" class="blk-muted" />
                </div>
                <div v-if="list.length > 1 || buttonLabel" class="arrows">
                    <a v-if="buttonLabel" class="blk-btn outline more" :href="href(buttonUrl) ?? '#'">{{ buttonLabel }}</a>
                    <template v-if="list.length > 1">
                    <button type="button" class="arrow" :aria-controls="uid" aria-label="Previous picture" :disabled="current === 0" @click="go(current - 1)">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
                    </button>
                    <button type="button" class="arrow" :aria-controls="uid" aria-label="Next picture" :disabled="atEnd" @click="go(current + 1)">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                    </button>
                    </template>
                </div>
            </div>
            <ul :id="uid" ref="track" class="track" tabindex="0" :aria-label="heading || 'Pictures'" @scroll.passive="update">
                <li v-for="(s, i) in list" :key="i" class="slide">
                    <component
                        :is="href(s.url) ? 'a' : 'div'" class="pic" :href="href(s.url)"
                        :target="href(s.url) && external(s.url) ? '_blank' : undefined" :rel="href(s.url) && external(s.url) ? 'noopener' : undefined"
                    >
                        <figure>
                            <ShowcaseFrame :kind="frame" :src="s.imageUrl" :alt="s.imageAlt" />
                            <figcaption v-if="s.title || s.text || href(s.url)">
                                <b v-if="s.title">{{ s.title }}<svg v-if="href(s.url)" class="go" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9" /></svg></b>
                                <span v-if="s.text" class="blk-muted">{{ s.text }}</span>
                                <span v-if="href(s.url) && external(s.url)" class="visually-hidden">(opens in a new tab)</span>
                            </figcaption>
                        </figure>
                    </component>
                </li>
            </ul>
            <div v-if="list.length > 1" class="dots" aria-hidden="true">
                <span v-for="(_, i) in list" :key="i" :class="{ on: i === current }" />
            </div>
        </div>
    </section>
</template>

<style scoped>
.carousel { container-type: inline-size; overflow: hidden; }
.head { align-items: flex-end; display: flex; flex-wrap: wrap; gap: 20px; justify-content: space-between; margin-bottom: 32px; }
.arrows { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; }
.more { margin-right: 6px; }
.arrow { align-items: center; background: transparent; border: 0; border-radius: 50%; box-shadow: inset 0 0 0 1.5px currentcolor; color: var(--site-heading); cursor: pointer; display: flex; height: 48px; justify-content: center; width: 48px; }
.arrow:not(:disabled):hover { background: var(--site-heading); color: var(--site-bg); }
.arrow:disabled { cursor: default; opacity: .35; }
/* Full width: the pictures scroll right out to the edges of the screen, so the next one peeks in rather than being cut at the page margin */
.track { --edge: calc((100cqw - min(100cqw, var(--site-width, 1120px))) / 2 + var(--site-gutter, 24px)); display: flex; gap: 28px; list-style: none; margin: 0 calc(-1 * var(--edge)); overflow-x: auto; overscroll-behavior-x: contain; padding: 8px var(--edge) 28px; scroll-padding: 0 var(--edge); scroll-snap-type: x mandatory; scrollbar-width: none; }
.track::-webkit-scrollbar { display: none; }
.track:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 2px; }
.slide { flex: none; scroll-snap-align: start; }
.f-phone .slide { width: min(230px, 62cqi); }
.f-browser .slide, .f-photo .slide, .f-plain .slide { width: min(460px, 82cqi); }
figure { display: flex; flex-direction: column; gap: 14px; margin: 0; }
.pic { color: inherit; display: block; text-decoration: none; }
a.pic :deep(.sf) { transition: transform .2s, box-shadow .2s; }
a.pic:hover :deep(.sf) { transform: var(--site-hover-move, translateY(-4px)); }
a.pic:hover b { text-decoration: underline; text-underline-offset: 3px; }
a.pic:focus-visible { border-radius: 8px; outline: 2px solid var(--site-primary); outline-offset: 6px; }
.go { margin-left: 6px; vertical-align: -1px; }
@media (prefers-reduced-motion: reduce) { a.pic :deep(.sf) { transition: none; } a.pic:hover :deep(.sf) { transform: none; } }
figcaption { display: flex; flex-direction: column; font-size: 15px; gap: 2px; line-height: 1.45; max-width: 30em; }
.dots { display: flex; gap: 8px; }
/* The heading colour: dark on light sections, light on dark and coloured ones */
.dots span { background: var(--site-heading); border-radius: 3px; height: 6px; opacity: .3; transition: width .2s; width: 6px; }
.dots span.on { opacity: 1; width: 24px; }
@media (prefers-reduced-motion: reduce) { .dots span { transition: none; } }
/* A set number in a row: the slides share the page width, phones show 2 at most, photos are squares */
.rows .track { gap: 20px; }
.rows .slide { --n: min(var(--per-row), 2); width: calc((100cqw - 2 * var(--edge) - (var(--n) - 1) * 20px) / var(--n)); }
@container (min-width: 700px) { .rows .slide { --n: min(var(--per-row), 3); } }
@container (min-width: 980px) { .rows .slide { --n: var(--per-row); } }
.carousel.rows.f-photo .slide :deep(.screen), .carousel.rows.f-plain .slide :deep(.screen) { aspect-ratio: 1; }
.carousel.rows.f-plain .slide :deep(.screen img) { object-fit: cover; }
/* The strip cuts off anything below it, so a photo's shadow stays small enough to fit and doesn't leave a band */
.carousel .slide :deep(.sf-photo .screen) { box-shadow: 0 8px 18px rgb(17 20 30 / 12%); }
.bare .blk-inner { display: flex; flex-direction: column; }
.bare .head { justify-content: flex-end; margin: -47px 0 0; order: 3; }
.bare .dots { order: 2; }
</style>
