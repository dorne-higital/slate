<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, layout?: string, cards?: string, filters?: string, which?: string, count?: string, buttonLabel?: string, buttonUrl?: string, counts?: string }>()
const all = inject<Ref<ProjectCard[]>>('siteProjects', ref([]))
const preview = inject<boolean>('blockPreview', false)
const layout = computed(() => choice('projects', 'layout', props.layout))
const tinted = computed(() => choice('projects', 'cards', props.cards) === 'tinted')
const outlined = computed(() => choice('projects', 'cards', props.cards) === 'outlined')
const counts = computed(() => choice('projects', 'counts', props.counts) === 'show')
const howMany = (c: string) => chosen.value.filter(p => p.category === c).length
// Outlined cards: each category keeps its tint everywhere on the site (projects page, project pages)
const catTint = (c: string) => categoryTint(c, source.value)

const sample: ProjectCard[] = [
    { title: 'Your first project', path: '#', category: 'New build', summary: 'Add projects in Projects and they show here.', cover: '', coverAlt: '', year: '2025', featured: true },
    { title: 'Another project', path: '#', category: 'Redesign', summary: '', cover: '', coverAlt: '', year: '2024', featured: false },
    { title: 'A personal one', path: '#', category: 'Personal', summary: '', cover: '', coverAlt: '', year: '2024', featured: false }
]
const source = computed(() => (all.value.length ? all.value : preview ? sample : []))
const chosen = computed(() => {
    let list = choice('projects', 'which', props.which) === 'featured' ? source.value.filter(p => p.featured) : source.value
    const n = Number.parseInt(props.count ?? '')
    if (n > 0) list = list.slice(0, n)
    return list
})
const categories = computed(() => [...new Set(chosen.value.map(p => p.category).filter(Boolean))])
const active = ref('')
const shown = computed(() => active.value ? chosen.value.filter(p => p.category === active.value) : chosen.value)
const showFilters = computed(() => choice('projects', 'filters', props.filters) === 'show' && categories.value.length > 1 && layout.value !== 'carousel')

// Carousel: scroll the track a card at a time
const track = ref<HTMLElement | null>(null)
const slide = (d: number) => track.value?.scrollBy({ left: d * (track.value.clientWidth * 0.8), behavior: 'smooth' })
const link = (p: ProjectCard) => (preview ? undefined : p.path)
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <div class="top">
                <BlockHeading :eyebrow="eyebrow" :heading="heading" :intro="intro" />
                <a v-if="buttonLabel" :class="outlined ? 'blk-btn outline small-btn' : 'more'" :href="buttonUrl || '#'">{{ buttonLabel }} →</a>
            </div>

            <div v-if="showFilters" class="chips" :class="{ 'chips-ol': outlined }" role="group" aria-label="Filter projects">
                <button type="button" :class="{ on: !active }" :aria-pressed="!active" @click="active = ''">All<span v-if="counts" class="cnt">{{ chosen.length }}</span></button>
                <button v-for="c in categories" :key="c" type="button" :class="[{ on: active === c }, outlined && active !== c && catTint(c)]" :aria-pressed="active === c" @click="active = c">{{ c }}<span v-if="counts" class="cnt">{{ howMany(c) }}</span></button>
            </div>

            <ul v-if="layout === 'rows'" class="rows">
                <li v-for="(p, i) in shown" :key="p.path + i" class="row" :class="{ flip: i % 2 }">
                    <component :is="link(p) ? 'a' : 'span'" :href="link(p)" class="row-img">
                        <img v-if="p.cover" :src="p.cover" :alt="p.coverAlt" loading="lazy">
                        <span v-else class="ph" aria-hidden="true" />
                    </component>
                    <div class="row-words">
                        <span v-if="p.category" class="cat">{{ p.category }}</span>
                        <h3><component :is="link(p) ? 'a' : 'span'" :href="link(p)">{{ p.title }}</component></h3>
                        <p v-if="p.summary" class="blk-muted">{{ p.summary }}</p>
                        <component :is="link(p) ? 'a' : 'span'" v-if="link(p) || preview" :href="link(p)" class="blk-btn outline">View project</component>
                    </div>
                </li>
            </ul>

            <div v-else :class="layout === 'carousel' ? 'car' : ''">
                <ul ref="track" :class="[layout === 'carousel' ? 'track' : 'grid', { tinted, outlined }]">
                    <li v-for="(p, i) in shown" :key="p.path + i">
                        <!-- Outlined: picture inset, name, the category as a tinted chip, year, and a "View project" line -->
                        <component :is="link(p) ? 'a' : 'div'" v-if="outlined" :href="link(p)" class="card ocard">
                            <span class="card-img">
                                <img v-if="p.cover" :src="p.cover" :alt="p.coverAlt" loading="lazy">
                                <span v-else class="ph" aria-hidden="true" />
                            </span>
                            <span class="o-body">
                                <b class="o-name">{{ p.title }}</b>
                                <span class="o-meta">
                                    <span v-if="p.category" class="blk-chip o-chip" :class="catTint(p.category)">{{ p.category }}</span>
                                    <span v-if="p.year" class="o-year">{{ p.year }}</span>
                                </span>
                                <span class="o-view">View project →</span>
                            </span>
                        </component>
                        <component :is="link(p) ? 'a' : 'div'" v-else :href="link(p)" class="card" :class="tinted && `tint-${i % 3}`">
                            <span class="card-img">
                                <img v-if="p.cover" :src="p.cover" :alt="p.coverAlt" loading="lazy">
                                <span v-else class="ph" aria-hidden="true" />
                                <span v-if="p.category && !tinted" class="pill">{{ p.category }}</span>
                            </span>
                            <span class="card-foot">
                                <span class="card-name">
                                    <span v-if="p.category && tinted" class="cat small">{{ p.category }}</span>
                                    <b>{{ p.title }}</b>
                                </span>
                                <span class="arrow" aria-hidden="true">↗</span>
                            </span>
                        </component>
                    </li>
                </ul>
                <div v-if="layout === 'carousel' && shown.length > 1" class="car-btns">
                    <button type="button" aria-label="Previous projects" @click="slide(-1)">‹</button>
                    <button type="button" aria-label="Next projects" @click="slide(1)">›</button>
                </div>
            </div>
            <p v-if="!shown.length" class="blk-muted">No projects yet.</p>
        </div>
    </section>
</template>

<style scoped>
.top { align-items: flex-end; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; }
.more { color: var(--site-primary); color: var(--site-primary-ink, var(--site-primary)); font-weight: 700; text-decoration: none; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chips button { background: var(--site-bg); border: 1.5px solid color-mix(in srgb, currentcolor 15%, transparent); border-radius: 999px; color: var(--site-heading); cursor: pointer; font: inherit; font-size: 15px; font-weight: 600; padding: 8px 18px; }
.chips button.on { background: var(--site-primary); border-color: var(--site-primary); color: var(--site-primary-text); }
.grid { display: grid; gap: 24px; grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr)); list-style: none; margin: 0; padding: 0; }
.card { background: var(--site-bg); border: var(--site-card-border, 1.5px solid color-mix(in srgb, currentcolor 10%, transparent)); border-radius: calc(var(--site-card-radius) + 4px); color: var(--site-heading); display: flex; flex-direction: column; height: 100%; overflow: hidden; text-decoration: none; transition: transform .2s, box-shadow .2s; }
a.card:hover { box-shadow: var(--site-shadow, 0 16px 40px rgb(0 0 0 / 10%)); filter: var(--site-hover-filter, none); transform: var(--site-hover-move, translateY(-4px)); }
.card-img { aspect-ratio: 4 / 3; background: var(--site-surface); display: block; overflow: hidden; position: relative; }
.card-img img { height: 100%; object-fit: cover; transition: transform .4s; width: 100%; }
a.card:hover .card-img img { transform: scale(1.04); }
.ph { background: linear-gradient(135deg, var(--site-surface), color-mix(in srgb, var(--site-primary) 18%, var(--site-surface))); display: block; height: 100%; width: 100%; }
.pill { background: color-mix(in srgb, var(--site-primary) 14%, white); border-radius: 999px; color: var(--site-primary); font-size: 14px; font-weight: 700; left: 12px; padding: 4px 12px; position: absolute; top: 12px; }
.card-foot { align-items: center; display: flex; justify-content: space-between; padding: 18px 20px; }
.card-foot b { font-size: 19px; }
.arrow { font-size: 18px; }
/* Tinted: very rounded cards, the picture framed on a soft colour (pale teal, yellow, lilac in turn), category above the name */
.tinted .card { border-radius: 28px; }
.tinted .card-img { background: #E3F2F3; margin: 10px 10px 0; padding: 18px 18px 0; border-radius: 20px; }
.tinted .tint-1 .card-img { background: #FFF1CC; }
.tinted .tint-2 .card-img { background: #ECE8F8; }
.tinted .card-img img { border-radius: 12px 12px 0 0; box-shadow: var(--site-shadow, 0 6px 20px rgb(0 0 0 / 10%)); display: block; }
.tinted .card-foot { padding: 16px 22px 20px; }
.card-name { display: flex; flex-direction: column; gap: 4px; }
.cat.small { font-size: 12px; }
/* Outlined cards */
.outlined .card { border-radius: calc(var(--site-card-radius) + 8px); }
.outlined .card-img { aspect-ratio: 16 / 10; border: var(--site-card-border, 0); border-radius: var(--site-card-radius); margin: 10px 10px 0; }
.o-body { display: flex; flex-direction: column; gap: 10px; padding: 16px 20px 20px; }
.o-name { font-family: var(--site-heading-font); font-size: 24px; font-weight: var(--site-heading-weight, 800); letter-spacing: var(--site-heading-tracking, -.02em); line-height: 1.1; }
.o-meta { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; }
.o-chip { font-size: 13px; padding: 3px 11px; }
.o-year { color: var(--site-muted); font-family: var(--site-eyebrow-font, inherit); font-size: 13px; }
.o-view { font-size: 14px; font-weight: 700; margin-top: auto; padding-top: 4px; }
.small-btn { min-height: 44px; padding: 10px 18px; font-size: 15px; }
.cnt { font-family: var(--site-eyebrow-font, inherit); font-size: 12px; margin-left: 8px; opacity: .75; }
.chips-ol button { border: 1.5px solid var(--site-heading); min-height: 44px; }
.chips-ol button.on { background: var(--site-dark); border-color: var(--site-dark); color: var(--site-on-dark); }
.chips-ol button:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 3px; }
.chips-ol button.blk-tint-1 { background: var(--site-tint-1, var(--site-bg)); }
.chips-ol button.blk-tint-2 { background: var(--site-tint-2, var(--site-bg)); }
.chips-ol button.blk-tint-3 { background: var(--site-tint-3, var(--site-bg)); }
.chips-ol button.blk-tint-4 { background: var(--site-tint-4, var(--site-bg)); }
.car { display: flex; flex-direction: column; gap: 16px; }
.track { display: grid; gap: 24px; grid-auto-columns: minmax(min(280px, 85%), calc((100% - 48px) / 3)); grid-auto-flow: column; list-style: none; margin: 0; overflow-x: auto; padding: 0 0 8px; scroll-snap-type: x mandatory; scrollbar-width: none; }
.track li { scroll-snap-align: start; }
.car-btns { display: flex; gap: 8px; justify-content: flex-end; }
.car-btns button { background: var(--site-bg); border: 1.5px solid color-mix(in srgb, currentcolor 15%, transparent); border-radius: var(--site-radius); color: var(--site-heading); cursor: pointer; font-size: 20px; height: 40px; width: 40px; }
.rows { display: flex; flex-direction: column; gap: 72px; list-style: none; margin: 0; padding: 0; }
.row { align-items: center; display: grid; gap: 48px; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); }
.row.flip .row-img { order: 2; }
.row-img { aspect-ratio: 4 / 3; background: var(--site-surface); border-radius: calc(var(--site-card-radius) + 4px); display: block; overflow: hidden; }
.row-img img { height: 100%; object-fit: cover; width: 100%; }
.row-words { align-items: flex-start; display: flex; flex-direction: column; gap: 14px; }
.row-words h3 { font-family: var(--site-heading-font); font-size: clamp(26px, 3cqi, 36px); margin: 0; }
.row-words h3 a { color: var(--site-heading); text-decoration: none; }
.cat { color: var(--site-primary); color: var(--site-primary-ink, var(--site-primary)); font-size: 14px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
@container site (max-width: 800px) { .row { gap: 20px; grid-template-columns: minmax(0, 1fr); } .row.flip .row-img { order: 0; } .track { grid-auto-columns: 82%; } }
</style>
