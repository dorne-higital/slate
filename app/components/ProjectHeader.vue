<script setup lang="ts">
// Top of every project page: back link, name, intro, cover, details and links. Content blocks follow.
// `path`: the project's address; the back link goes to the page above it (/work unless the site changed it)
// `theme`: Layout › Project pages picks the classic layout or the strip (chip, title, facts strip, buttons, wide cover)
const props = defineProps<{ title: string, project: ProjectMeta, path?: string, theme?: SiteTheme }>()
const back = computed(() => (props.path ? props.path.slice(0, props.path.lastIndexOf('/')) : '') || PROJECTS_PATH)
const strip = computed(() => props.theme?.projectHeader === 'strip')
const projects = inject<Ref<ProjectCard[]>>('siteProjects', ref([]))
const facts = computed(() => [...(props.project.year ? [{ label: 'Year', value: props.project.year }] : []), ...(props.project.details ?? [])])
const ask = computed(() => (props.theme?.projectAskLabel ? { label: props.theme.projectAskLabel, url: props.theme.projectAskUrl || '#' } : null))
</script>

<template>
    <!-- Strip: category chip, big title, a strip of facts, buttons, then a wide cover -->
    <section v-if="strip" class="blk ph ps">
        <div class="blk-inner">
            <a :href="back" class="back">← All work</a>
            <span v-if="project.category" class="blk-chip ps-chip" :class="categoryTint(project.category, projects.length ? projects : [project])">{{ project.category }}</span>
            <h1><MarkText :text="title" /></h1>
            <p v-if="project.summary" class="blk-muted lead">{{ project.summary }}</p>
            <dl v-if="facts.length" class="facts">
                <div v-for="(d, i) in facts" :key="i"><dt>{{ d.label }}</dt><dd>{{ d.value }}</dd></div>
            </dl>
            <div v-if="project.links?.length || ask" class="blk-btns">
                <a v-for="(l, i) in project.links" :key="i" :href="l.url" class="blk-btn" :class="{ outline: i > 0 }" target="_blank" rel="noopener">{{ l.label }} ↗</a>
                <a v-if="ask" :href="ask.url" class="blk-btn" :class="project.links?.length ? 'outline' : ''">{{ ask.label }}</a>
            </div>
            <div class="wide">
                <img v-if="project.cover" :src="project.cover" :alt="project.coverAlt || ''" fetchpriority="high">
                <span v-else class="empty" aria-hidden="true" />
            </div>
        </div>
    </section>
    <section v-else class="blk ph">
        <div class="blk-inner">
            <a :href="back" class="back">← All work</a>
            <p v-if="project.category" class="blk-eyebrow"><EyebrowText :text="project.category" /></p>
            <h1><MarkText :text="title" /></h1>
            <p v-if="project.summary" class="blk-muted lead">{{ project.summary }}</p>
            <div class="grid">
                <div class="cover">
                    <img v-if="project.cover" :src="project.cover" :alt="project.coverAlt || ''" fetchpriority="high">
                    <span v-else class="empty" aria-hidden="true" />
                </div>
                <aside class="side">
                    <dl>
                        <div v-if="project.year"><dt>Year</dt><dd>{{ project.year }}</dd></div>
                        <div v-for="(d, i) in project.details" :key="i"><dt>{{ d.label }}</dt><dd>{{ d.value }}</dd></div>
                    </dl>
                    <div v-if="project.links?.length" class="links">
                        <a v-for="(l, i) in project.links" :key="i" :href="l.url" class="blk-btn" :class="{ outline: i > 0 }" target="_blank" rel="noopener">{{ l.label }} ↗</a>
                    </div>
                </aside>
            </div>
        </div>
    </section>
</template>

<style scoped>
.ph { padding-top: 56px; }
.back { color: var(--site-primary); font-weight: 700; text-decoration: none; }
h1 { color: var(--site-heading); font-family: var(--site-heading-font); font-size: var(--site-h1-size, clamp(36px, 5cqi, 60px)); font-weight: var(--site-heading-weight, 800); letter-spacing: var(--site-h1-tracking, var(--site-heading-tracking, -.03em)); line-height: var(--site-h1-leading, 1.05); margin: 0; text-transform: var(--site-heading-case, none); }
.lead { font-size: 19px; max-width: 40em; }
.grid { align-items: start; border-top: 1px solid color-mix(in srgb, currentcolor 12%, transparent); display: grid; gap: 48px; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); margin-top: 8px; padding-top: 32px; }
.cover img { border-radius: calc(var(--site-card-radius) + 4px); display: block; height: auto; width: 100%; }
.empty { aspect-ratio: 16 / 10; background: var(--site-surface); border-radius: calc(var(--site-card-radius) + 4px); display: block; }
.side { display: flex; flex-direction: column; gap: 28px; }
dl { display: flex; flex-direction: column; gap: 20px; margin: 0; }
dt { color: var(--site-muted); font-size: 14px; font-weight: 600; }
dd { color: var(--site-heading); font-size: 18px; font-weight: 700; margin: 2px 0 0; }
.links { align-items: flex-start; display: flex; flex-direction: column; gap: 10px; }
/* Strip */
.ps .blk-inner { align-items: flex-start; display: flex; flex-direction: column; gap: 20px; }
.ps-chip { font-size: 14px; }
.ps h1 { max-width: 14em; }
.facts { border-bottom: 1.5px solid var(--site-heading); border-top: 1.5px solid var(--site-heading); display: grid; gap: 0; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); margin: 8px 0 0; width: 100%; }
.facts > div { padding: 14px 20px 14px 0; }
.facts > div + div { border-left: 1px solid color-mix(in srgb, var(--site-heading) 22%, transparent); padding-left: 20px; }
.facts dt { font-family: var(--site-eyebrow-font, inherit); font-size: 12px; letter-spacing: .06em; text-transform: uppercase; }
.facts dd { font-size: 17px; }
.wide { margin-top: 16px; width: 100%; }
.wide img, .wide .empty { border: var(--site-card-border, 0); border-radius: calc(var(--site-card-radius) + 8px); display: block; height: auto; width: 100%; }
@container site (max-width: 600px) {
    .facts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .facts > div, .facts > div + div { border-left: 0; border-top: 1px solid color-mix(in srgb, var(--site-heading) 22%, transparent); padding: 12px 12px 12px 0; }
    .facts > div:nth-child(-n+2) { border-top: 0; }
}
@container site (max-width: 800px) { .grid { gap: 28px; grid-template-columns: minmax(0, 1fr); } }
</style>
