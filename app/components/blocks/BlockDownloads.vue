<script setup lang="ts">
// Files to open or download (rules, forms, price lists), as tiles with a document icon or a plain list
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, style?: string, items?: { title?: string, url?: string, note?: string }[] }>()
const docs = computed(() => (props.items ?? []).filter(d => d.title))
const list = computed(() => choice('downloads', 'style', props.style) === 'list')
const kind = (url?: string) => (/\.pdf($|\?)/i.test(url ?? '') ? 'PDF' : '')
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" :intro="intro" centre />
            <ul class="docs" :class="list ? 'as-list' : 'as-tiles'">
                <li v-for="(d, i) in docs" :key="i">
                    <a :href="d.url || '#'" target="_blank" rel="noopener">
                        <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M12 11v6M9.5 14.5 12 17l2.5-2.5" /></svg>
                        <span class="name">{{ d.title }}</span>
                        <span v-if="d.note || kind(d.url)" class="note">{{ d.note || kind(d.url) }}</span>
                    </a>
                </li>
            </ul>
        </div>
    </section>
</template>

<style scoped>
.blk-inner { display: flex; flex-direction: column; gap: 32px; }
.docs { list-style: none; margin: 0; padding: 0; }
a { color: inherit; text-decoration: none; }
.ico { fill: none; flex: none; height: 28px; stroke: currentcolor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.6; width: 28px; }
.name { font-weight: 600; }
.note { font-size: 13px; opacity: .65; }
/* Tiles: centred cards, wrapping, the last row centred */
.as-tiles { display: flex; flex-wrap: wrap; gap: 20px; justify-content: center; }
.as-tiles li { flex: 0 1 300px; }
.as-tiles a { align-items: center; border: 1px solid color-mix(in srgb, currentcolor 15%, transparent); border-radius: var(--site-card-radius); display: flex; flex-direction: column; gap: 10px; height: 100%; padding: 24px 20px; text-align: center; transition: border-color .15s, transform .15s; }
.as-tiles .name { font-size: 14px; letter-spacing: .06em; text-transform: uppercase; }
.as-tiles a:hover { border-color: var(--site-primary); transform: translateY(-2px); }
.as-tiles .ico { color: var(--site-primary-ink, var(--site-primary)); }
/* List: one row each */
.as-list { border-top: 1px solid color-mix(in srgb, currentcolor 15%, transparent); margin: 0 auto; max-width: 760px; width: 100%; }
.as-list li { border-bottom: 1px solid color-mix(in srgb, currentcolor 15%, transparent); }
.as-list a { align-items: center; display: flex; gap: 14px; padding: 16px 4px; }
.as-list .note { margin-left: auto; }
.as-list a:hover .name { text-decoration: underline; }
a:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .as-tiles a { transition: none; } }
</style>
