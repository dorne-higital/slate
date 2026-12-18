<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, columns?: string, style?: string, items?: { icon?: string, title?: string, text?: string, tint?: string }[] }>()
const cols = computed(() => choice('featureGrid', 'columns', props.columns))
const look = computed(() => choice('featureGrid', 'style', props.style))
const cards = computed(() => look.value === 'cards')
const tints = computed(() => look.value === 'tints')
const list = computed(() => (props.items ?? []).map(f => ({ ...f, path: showcaseIcon(f.icon) })))
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <div v-if="eyebrow || heading || intro" class="blk-head centre">
                <p v-if="eyebrow" class="blk-eyebrow"><EyebrowText :text="eyebrow" /></p>
                <h2 v-if="heading"><MarkText :text="heading" /></h2>
                <RichText :text="intro" :full="false" class="blk-muted" />
            </div>
            <ul class="grid" :class="[`c-${cols}`, { cards, tiles: look === 'tiles', tints }]">
                <li v-for="(f, i) in list" :key="i" :class="[{ 'blk-card': cards, [`t-${i % 4}`]: look === 'tiles' }, tints && tintClass(i, f.tint)]">
                    <span v-if="tints" class="num">{{ String(i + 1).padStart(2, '0') }}</span>
                    <span v-else class="icon" aria-hidden="true">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path :d="f.path" /></svg>
                    </span>
                    <h3 v-if="f.title">{{ f.title }}</h3>
                    <RichText :text="f.text" :full="false" class="blk-muted" />
                </li>
            </ul>
        </div>
    </section>
</template>

<style scoped>
.grid { display: grid; gap: 20px; list-style: none; margin: 20px 0 0; padding: 0; }
.c-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.c-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.c-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
li { display: flex; flex-direction: column; gap: 12px; }
.cards li { padding: 26px; }
.icon { align-items: center; background: color-mix(in srgb, var(--site-primary) 13%, transparent); border-radius: 12px; color: var(--site-primary); display: flex; height: 48px; justify-content: center; width: 48px; }
/* Tiles: very rounded cards a shade off the section, each icon on its own colour (main, accent, pale teal, white in turn) */
.tiles li { background: color-mix(in srgb, currentcolor 6%, transparent); border-radius: max(var(--site-card-radius), 20px); gap: 14px; padding: 28px; }
.sec.bg-dark .tiles li { background: color-mix(in srgb, var(--site-dark), #fff 6%); background: oklch(from var(--site-dark) calc(l + .05) calc(c * 1.2) h); }
.tiles .icon { border-radius: 16px; height: 52px; width: 52px; }
.tiles .t-0 .icon { background: var(--theme-primary); color: var(--theme-primary-text); }
.tiles .t-1 .icon { background: var(--site-accent); color: var(--site-accent-text); }
.tiles .t-2 .icon { background: #A8DADC; color: #1D2230; color: var(--site-dark); }
.tiles .t-3 .icon { background: #fff; color: #1D2230; color: var(--site-dark); }
h3 { color: var(--site-heading); font-family: var(--site-heading-font); font-size: 19px; margin: 0; }
li :deep(p) { font-size: 15px; line-height: 1.55; }
/* Tint cards: outlined, numbered, each in a tint; a sideways row on phones */
.tints li { border: var(--site-card-border, 0); border-radius: calc(var(--site-card-radius) + 6px); box-shadow: var(--site-card-ring, none); gap: 10px; padding: 24px; }
.tints h3 { color: inherit; font-size: 22px; font-weight: var(--site-heading-weight, 800); letter-spacing: var(--site-heading-tracking, -.02em); line-height: 1.1; }
.tints :deep(.blk-muted) { color: inherit; opacity: .9; }
.num { align-self: flex-start; border: 1.5px solid currentcolor; border-radius: 8px; font-family: var(--site-eyebrow-font, inherit); font-size: 13px; padding: 2px 8px; }
@container site (max-width: 640px) {
    .grid.tints { display: flex; gap: 12px; margin-left: calc(-1 * var(--site-gutter-phone, 24px)); margin-right: calc(-1 * var(--site-gutter-phone, 24px)); overflow-x: auto; padding: 0 var(--site-gutter-phone, 24px) 8px; scroll-padding: 0 var(--site-gutter-phone, 24px); scroll-snap-type: x mandatory; }
    .tints li { flex: 0 0 250px; scroll-snap-align: start; }
}
@container site (max-width: 900px) { .c-3, .c-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@container site (max-width: 560px) { .grid { grid-template-columns: minmax(0, 1fr) !important; } }
</style>
