<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, columns?: string, style?: string, items?: { title?: string, text?: string, icon?: string, tint?: string, linkLabel?: string, url?: string }[] }>()
const cols = computed(() => Number(choice('services', 'columns', props.columns)))
const tints = computed(() => choice('services', 'style', props.style) === 'tints')
</script>

<template>
    <section class="blk" :class="{ 'blk-alt': !tints }">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" :intro="intro" />
            <!-- Tint cards: numbered, coloured in turn, the whole card a link -->
            <ul v-if="tints" class="grid tgrid" :style="{ '--cols': cols }">
                <li v-for="(item, i) in items" :key="i">
                    <component :is="item.url ? 'a' : 'div'" :href="item.url || undefined" class="tcard" :class="tintClass(i, item.tint)">
                        <span class="tnum">{{ String(i + 1).padStart(2, '0') }}</span>
                        <img v-if="item.icon" :src="item.icon" alt="" class="icon" loading="lazy">
                        <b class="ttitle">{{ item.title }}</b>
                        <RichText :text="item.text" :full="false" as="span" class="tdesc" />
                        <span v-if="item.linkLabel" class="tmore">{{ item.linkLabel }}</span>
                    </component>
                </li>
            </ul>
            <ul v-else class="grid" :style="{ '--cols': cols }">
                <li v-for="(item, i) in items" :key="i" class="card">
                    <img v-if="item.icon" :src="item.icon" alt="" class="icon" loading="lazy">
                    <b>{{ item.title }}</b>
                    <RichText :text="item.text" :full="false" as="span" class="desc" />
                </li>
            </ul>
        </div>
    </section>
</template>

<style scoped>
.grid { display: grid; gap: 20px; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); list-style: none; margin: 8px 0 0; padding: 0; }
.card { background: var(--site-bg); border-radius: var(--site-card-radius); display: flex; flex-direction: column; gap: 8px; padding: 24px; }
.icon { height: 48px; margin-bottom: 6px; object-fit: contain; width: 48px; }
.card b { font-size: 19px; }
.card :deep(.desc) { color: var(--site-muted); line-height: 1.55; }
/* Tint cards */
.tgrid { gap: 24px; }
.tcard { border: var(--site-card-border, 0); border-radius: calc(var(--site-card-radius) + 6px); box-shadow: var(--site-card-ring, none); display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 220px; padding: 24px; text-decoration: none; transition: filter .15s; }
a.tcard:hover { filter: brightness(.95); }
a.tcard:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 3px; }
.tnum { font-family: var(--site-eyebrow-font, inherit); font-size: 13px; letter-spacing: .06em; opacity: .8; }
.ttitle { color: inherit; font-family: var(--site-heading-font); font-size: 24px; font-weight: var(--site-heading-weight, 800); letter-spacing: var(--site-heading-tracking, -.02em); line-height: 1.08; }
.tcard :deep(.tdesc) { color: inherit; font-size: 15px; line-height: 1.55; opacity: .9; }
.tmore { font-size: 14px; font-weight: 700; margin-top: auto; padding-top: 6px; }
@media (prefers-reduced-motion: reduce) { .tcard { transition: none; } }
/* Phones: a row that scrolls sideways, a card at a time */
@container site (max-width: 640px) {
    .tgrid { display: flex; gap: 12px; margin-left: calc(-1 * var(--site-gutter-phone, 24px)); margin-right: calc(-1 * var(--site-gutter-phone, 24px)); overflow-x: auto; padding: 0 var(--site-gutter-phone, 24px) 8px; scroll-padding: 0 var(--site-gutter-phone, 24px); scroll-snap-type: x mandatory; }
    .tgrid > li { flex: 0 0 240px; scroll-snap-align: start; }
}
@container site (max-width: 900px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@container site (max-width: 560px) { .grid { grid-template-columns: minmax(0, 1fr); } }
</style>
