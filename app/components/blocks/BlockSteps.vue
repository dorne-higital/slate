<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, style?: string, items?: { title?: string, text?: string, tint?: string }[] }>()
const ruled = computed(() => choice('steps', 'style', props.style) === 'ruled')
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" :intro="intro" />
            <ol class="steps" :class="{ ruled }">
                <li v-for="(s, i) in items" :key="i">
                    <span class="n" :class="ruled && tintClass(i, s.tint)" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
                    <b>{{ s.title }}</b>
                    <RichText :text="s.text" :full="false" as="span" class="blk-muted" />
                </li>
            </ol>
        </div>
    </section>
</template>

<style scoped>
.steps { counter-reset: s; display: grid; gap: 32px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); list-style: none; margin: 8px 0 0; padding: 0; }
li { border-top: 2px solid color-mix(in srgb, currentcolor 15%, transparent); display: flex; flex-direction: column; gap: 8px; padding-top: 20px; }
.n { color: var(--site-primary); font-family: var(--site-heading-font); font-size: 40px; font-weight: var(--site-heading-weight, 800); line-height: 1; }
b { color: var(--site-heading); font-size: 20px; }
/* Ruled: one firm line across the top, thin lines between the steps, small tinted number tags */
.ruled { border-top: 2px solid var(--site-heading); gap: 0; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); margin-top: 16px; }
.ruled li { border-top: 0; gap: 6px; padding: 24px 28px 0 0; }
.ruled li + li { border-left: 1px solid color-mix(in srgb, var(--site-heading) 22%, transparent); padding-left: 28px; }
.ruled .n { align-self: flex-start; color: var(--site-heading); border: 1.5px solid var(--site-heading); border-radius: 8px; font-family: var(--site-eyebrow-font, inherit); font-size: 13px; font-weight: 400; padding: 2px 8px; }
/* Tinted tags keep the tint's own words colour, so they stay readable on dark and coloured sections */
.ruled .n.blk-tint-1 { color: var(--site-tint-1-heading, var(--site-heading)); }
.ruled .n.blk-tint-2 { color: var(--site-tint-2-heading, var(--site-heading)); }
.ruled .n.blk-tint-3 { color: var(--site-tint-3-heading, var(--site-heading)); }
.ruled .n.blk-tint-4 { color: var(--site-tint-4-heading, var(--site-heading)); }
.ruled .n.blk-tint-white { color: var(--site-dark); }
.ruled .n[class*='blk-tint-'] { border-color: currentcolor; }
.ruled b { font-family: var(--site-heading-font); font-size: 28px; font-weight: var(--site-heading-weight, 800); letter-spacing: var(--site-heading-tracking, -.02em); line-height: 1.1; margin-top: 8px; }
@container site (max-width: 700px) {
    .ruled { grid-template-columns: minmax(0, 1fr); }
    .ruled li, .ruled li + li { border-bottom: 1px solid color-mix(in srgb, var(--site-heading) 22%, transparent); border-left: 0; padding: 16px 0; }
    .ruled b { font-size: 22px; }
}
</style>
