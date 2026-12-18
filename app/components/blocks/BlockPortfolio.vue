<script setup lang="ts">
// Pictures from the media library: the starred ones, one category, or every category with filters.
// The list comes from the page data (sitePortfolio), so adding work in Media updates every page using it.
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, source?: string, category?: string, onlyFavourites?: string, layout?: string, columns?: string, captions?: string, count?: string, buttonLabel?: string, buttonUrl?: string, gap?: string, width?: string, filters?: string }>()
const library = inject<Ref<PortfolioImage[]>>('sitePortfolio', ref([]))
const preview = inject<boolean>('blockPreview', false)

const source = computed(() => choice('portfolio', 'source', props.source) as PortfolioSource)
const layout = computed(() => choice('portfolio', 'layout', props.layout))
const cols = computed(() => Number(choice('portfolio', 'columns', props.columns)))
const captions = computed(() => choice('portfolio', 'captions', props.captions) === 'yes')

const chosen = computed(() => portfolioImages(library.value, {
    source: source.value,
    category: props.category,
    onlyFavourites: choice('portfolio', 'onlyFavourites', props.onlyFavourites) === 'yes',
    count: Number.parseInt(props.count ?? '') || 0
}))

// "Every category": filter chips above the pictures
const categories = computed(() => (source.value === 'all' && choice('portfolio', 'filters', props.filters) === 'show' ? mediaCategoriesOf(chosen.value) : []))
const tight = computed(() => choice('portfolio', 'gap', props.gap) === 'tight')
const narrow = computed(() => choice('portfolio', 'width', props.width) === 'narrow')
const active = ref('')
const shown = computed(() => (active.value ? chosen.value.filter(i => i.categories.some(c => c.toLowerCase() === active.value.toLowerCase())) : chosen.value))

// What the editor shows before any pictures are starred or categorised
const emptyHint = computed(() => {
    if (source.value === 'favourites') return 'Star pictures in Media and they show here.'
    if (source.value === 'category' && !props.category) return 'Choose a category in the panel on the right.'
    if (source.value === 'category') return `No pictures in “${props.category}” yet. Add some in Media.`
    return 'Put pictures in categories in Media and they show here.'
})

// Lightbox: click a picture to see it large; arrows and Escape work
const open = ref<number | null>(null)
watch(shown, () => (open.value = null))
const show = (i: number) => { if (!preview) open.value = i }
const move = (d: number) => { if (open.value !== null) open.value = (open.value + d + shown.value.length) % shown.value.length }
function onKey(e: KeyboardEvent) {
    if (open.value === null) return
    if (e.key === 'Escape') open.value = null
    if (e.key === 'ArrowRight') move(1)
    if (e.key === 'ArrowLeft') move(-1)
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
    <section class="blk">
        <div class="blk-inner" :class="{ narrow }">
            <div class="top">
                <BlockHeading :eyebrow="eyebrow" :heading="heading" :intro="intro" />
                <a v-if="buttonLabel" class="more" :href="buttonUrl || '#'">{{ buttonLabel }} →</a>
            </div>

            <div v-if="categories.length > 1" class="chips" role="group" aria-label="Filter pictures">
                <button type="button" :class="{ on: !active }" :aria-pressed="!active" @click="active = ''">All</button>
                <button v-for="c in categories" :key="c" type="button" :class="{ on: active === c }" :aria-pressed="active === c" @click="active = c">{{ c }}</button>
            </div>

            <ul v-if="shown.length" class="pics" :class="[`l-${layout}`, { tight }]" :style="{ '--cols': cols }">
                <li v-for="(img, i) in shown" :key="img.id">
                    <figure>
                        <button type="button" class="shot" :aria-label="`View ${img.alt || `picture ${i + 1}`} larger`" @click="show(i)">
                            <img :src="img.url" :alt="img.alt" :width="img.width ?? undefined" :height="img.height ?? undefined" loading="lazy">
                        </button>
                        <figcaption v-if="captions && img.alt" class="blk-muted">{{ img.alt }}</figcaption>
                    </figure>
                </li>
            </ul>
            <p v-else-if="preview" class="empty">{{ emptyHint }}</p>
        </div>

        <div v-if="open !== null && shown[open]" class="lb" role="dialog" aria-modal="true" aria-label="Picture viewer" @click.self="open = null">
            <img :src="shown[open]!.url" :alt="shown[open]!.alt">
            <p v-if="shown[open]!.alt" class="lb-cap">{{ shown[open]!.alt }}</p>
            <button type="button" class="lb-btn close" aria-label="Close" @click="open = null">✕</button>
            <template v-if="shown.length > 1">
                <button type="button" class="lb-btn prev" aria-label="Previous picture" @click="move(-1)">‹</button>
                <button type="button" class="lb-btn next" aria-label="Next picture" @click="move(1)">›</button>
            </template>
        </div>
    </section>
</template>

<style scoped>
.top { align-items: flex-end; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; }
.more { color: var(--site-primary); font-weight: 700; text-decoration: none; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chips button { background: var(--site-bg); border: 1.5px solid color-mix(in srgb, currentcolor 15%, transparent); border-radius: 999px; color: var(--site-heading); cursor: pointer; font: inherit; font-size: 15px; font-weight: 600; min-height: 40px; padding: 8px 18px; }
.chips button.on { background: var(--site-primary); border-color: var(--site-primary); color: var(--site-primary-text); }
.pics { list-style: none; margin: 0; padding: 0; }
/* Masonry: columns, so each picture keeps its own shape */
.l-masonry { column-count: var(--cols); column-gap: 16px; }
.l-masonry li { break-inside: avoid; margin-bottom: 16px; }
.l-square, .l-wide { display: grid; gap: 16px; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); }
figure { display: flex; flex-direction: column; gap: 8px; margin: 0; }
.shot { background: var(--site-surface); border: 0; border-radius: var(--site-card-radius); cursor: zoom-in; display: block; overflow: hidden; padding: 0; width: 100%; }
.shot img { display: block; height: auto; transition: transform .35s; width: 100%; }
.shot:hover img { transform: scale(1.03); }
.l-square .shot img { aspect-ratio: 1; object-fit: cover; }
.narrow { max-width: 920px; }
.pics.tight { --g: 6px; }
.tight.l-masonry { column-gap: var(--g); }
.tight.l-masonry li { margin-bottom: var(--g); }
.tight.l-square, .tight.l-wide { gap: var(--g); }
.l-wide .shot img { aspect-ratio: 16 / 10; object-fit: cover; }
figcaption { font-size: 14px; }
.empty { background: var(--site-surface); border-radius: 8px; color: var(--site-muted); padding: 40px; text-align: center; }
.lb { align-items: center; background: rgb(10 10 12 / 92%); display: flex; flex-direction: column; gap: 12px; inset: 0; justify-content: center; padding: 48px 64px; position: fixed; z-index: 100; }
.lb img { max-height: 84vh; max-width: 100%; object-fit: contain; }
.lb-cap { color: #ddd; margin: 0; text-align: center; }
.lb-btn { background: rgb(255 255 255 / 12%); border: 0; border-radius: 50%; color: #fff; cursor: pointer; font-size: 24px; height: 44px; position: absolute; width: 44px; }
.close { right: 16px; top: 16px; }
.prev { left: 12px; top: 50%; }
.next { right: 12px; top: 50%; }
@container site (max-width: 800px) {
    .l-masonry { column-count: 2; column-gap: 10px; }
    .l-masonry li { margin-bottom: 10px; }
    .l-square, .l-wide { gap: 10px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .lb { padding: 56px 12px; }
}
</style>
