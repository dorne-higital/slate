<script setup lang="ts">
// A card per app or product: icon, name, a small line, description, ticked points and its own store links.
type App = { iconUrl?: string, title?: string, subtitle?: string, text?: string, points?: string, appStoreUrl?: string, googlePlayUrl?: string, linkLabel?: string, linkUrl?: string, screenUrl?: string, screenAlt?: string, tint?: string }
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, columns?: string, style?: string, items?: App[] }>()
const preview = inject<boolean>('blockPreview', false)
const cols = computed(() => choice('appCards', 'columns', props.columns))
const look = computed(() => choice('appCards', 'style', props.style))
const list = computed(() => (props.items ?? []).map(a => ({ ...a, lines: (a.points ?? '').split('\n').map(l => l.trim()).filter(Boolean) })))
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <div v-if="eyebrow || heading || intro" class="blk-head">
                <p v-if="eyebrow" class="blk-eyebrow"><EyebrowText :text="eyebrow" /></p>
                <h2 v-if="heading"><MarkText :text="heading" /></h2>
                <RichText :text="intro" :full="false" class="blk-muted" />
            </div>
            <ul class="grid" :class="[`c-${cols}`, `s-${look}`]">
                <li v-for="(a, i) in list" :key="i" class="card" :class="[`t-${i % 3}`, look === 'tints' && tintClass(i, a.tint), { 'has-screen': look === 'tints' && a.screenUrl }]">
                    <img v-if="look === 'tints' && a.screenUrl" :src="a.screenUrl" :alt="a.screenAlt || ''" class="screen" loading="lazy">
                    <div class="top">
                        <img v-if="a.iconUrl" class="icon" :src="a.iconUrl" alt="" loading="lazy">
                        <span v-else-if="preview" class="icon empty" aria-hidden="true">Icon</span>
                        <div class="name">
                            <h3 v-if="a.title">{{ a.title }}</h3>
                            <span v-if="a.subtitle" class="sub" :class="look === 'tints' && 'blk-chip sub-chip'">{{ a.subtitle }}</span>
                        </div>
                    </div>
                    <RichText :text="a.text" :full="false" class="desc" />
                    <ul v-if="a.lines.length" class="points">
                        <li v-for="(l, j) in a.lines" :key="j">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                            {{ l }}
                        </li>
                    </ul>
                    <StoreLinks class="links" :app-store="a.appStoreUrl" :google-play="a.googlePlayUrl" :link-label="a.linkLabel" :link-url="a.linkUrl" :on-light="look !== 'outline'" />
                </li>
            </ul>
        </div>
    </section>
</template>

<style scoped>
.grid { display: grid; gap: 28px; list-style: none; margin: 12px 0 0; padding: 0; }
.c-1 { grid-template-columns: minmax(0, 1fr); }
.c-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.c-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.card { border-radius: max(var(--site-card-radius), 20px); display: flex; flex-direction: column; gap: 18px; padding: 36px; }
/* Tinted and grey cards are always light, so their words are dark whatever the section */
.s-tinted .card, .s-plain .card { --site-heading: var(--site-dark); color: color-mix(in srgb, var(--site-dark) 82%, #fff); }
.s-tinted .t-0 { background: #E3F2F3; }
.s-tinted .t-1 { background: #FFF1CC; }
.s-tinted .t-2 { background: #ECE8F8; }
.s-plain .card { background: #F3F3F6; }
.s-outline .card { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, currentcolor 18%, transparent); }
/* Your tints: outlined, a tilted phone screenshot on the right */
.s-tints .card { --site-heading: var(--site-dark); border: var(--site-card-border, 0); box-shadow: var(--site-card-ring, none); overflow: hidden; position: relative; }
.s-tints .card.has-screen { padding-right: 44%; min-height: 380px; }
.screen { aspect-ratio: 9 / 19.5; background: var(--site-dark); border: 6px solid var(--site-dark); border-radius: 28px; object-fit: cover; object-position: top; position: absolute; right: 6%; top: 36px; transform: rotate(calc(var(--site-tilt, 0) * 6deg)); width: 34%; }
.sub-chip { align-self: flex-start; background: var(--site-bg); font-size: 13px; margin-top: 4px; padding: 3px 11px; }
.top { align-items: center; display: flex; gap: 18px; }
.icon { background: #fff; border-radius: 22%; box-shadow: var(--site-shadow, 0 4px 14px rgb(0 0 0 / 8%)); flex: none; height: 72px; object-fit: cover; width: 72px; }
.icon.empty { align-items: center; color: #6b6f80; display: flex; font-size: 12px; justify-content: center; }
.name { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
h3 { color: var(--site-heading); font-family: var(--site-heading-font); font-size: 28px; line-height: 1.15; margin: 0; }
.sub { font-size: 15px; font-weight: 600; }
.desc :deep(p) { font-size: 17px; line-height: 1.55; margin: 0; }
.points { display: flex; flex-direction: column; gap: 10px; list-style: none; margin: 0; padding: 0; }
.points li { align-items: flex-start; color: var(--site-heading); display: flex; font-size: 16px; gap: 10px; line-height: 1.45; }
.points svg { color: var(--site-primary-on-white, var(--site-primary)); flex: none; margin-top: 1px; }
.s-outline .points svg { color: var(--site-primary-ink, var(--site-primary)); }
.links { margin-top: auto; padding-top: 6px; }
.c-3 .card { padding: 28px; }
.c-3 h3 { font-size: 23px; }
.c-3 .icon { height: 60px; width: 60px; }
@media (max-width: 960px) { .c-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 700px) {
    .grid { gap: 18px; grid-template-columns: minmax(0, 1fr) !important; }
    .card, .c-3 .card { padding: 26px; }
    h3 { font-size: 24px; }
    .icon { height: 60px; width: 60px; }
    /* Phones: the screenshot moves under the words, big enough to read, and runs off the bottom of the card */
    .s-tints .card.has-screen { min-height: 0; padding-bottom: 0; padding-right: 26px; }
    .screen { align-self: center; border-radius: 26px; margin: 10px 0 -62%; order: 1; position: relative; right: auto; top: auto; width: 62%; }
}
</style>
