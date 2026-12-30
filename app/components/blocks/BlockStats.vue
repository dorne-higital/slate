<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, align?: string, size?: string, style?: string, box?: string, items?: { value?: string, label?: string }[] }>()
const band = computed(() => choice('stats', 'style', props.style) === 'band')
// Card: all the numbers in one card with lines between, or a card each (the theme's card style; tinted takes the site's tints in turn)
const box = computed(() => choice('stats', 'box', props.box))
const panel = computed(() => box.value === 'panel')
const cards = computed(() => box.value === 'cards' || box.value === 'tinted')
const tinted = computed(() => box.value === 'tinted')
const centre = computed(() => choice('stats', 'align', props.align) === 'centre')
const small = computed(() => choice('stats', 'size', props.size) === 'small')
// Up to 4 a row on tablets and computers, 2 on phones (fewer when there are fewer numbers)
const cols = computed(() => ({ '--cols': Math.max(1, Math.min(props.items?.length ?? 1, 4)), '--cols-phone': Math.max(1, Math.min(props.items?.length ?? 1, 2)) }))
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" :centre="centre" />
            <dl class="stats" :class="{ centre, small, band, panel, 'blk-card': panel, cards, tinted }" :style="cols">
                <div v-for="(s, i) in items" :key="i" class="stat" :class="cards && (tinted ? `blk-card blk-tint-${(i % 4) + 1}` : 'blk-card')">
                    <dt :class="{ 'blk-muted': !tinted }">{{ s.label }}</dt>
                    <dd class="num" :class="band && `t${(i % 4) + 1}`">{{ s.value }}</dd>
                </div>
            </dl>
        </div>
    </section>
</template>

<style scoped>
.stats { display: grid; gap: 32px; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); margin: 0; }
.stat { display: flex; flex-direction: column-reverse; gap: 6px; min-width: 0; }
.num { overflow-wrap: anywhere; color: var(--site-primary); font-family: var(--site-heading-font); font-size: clamp(44px, 6cqi, 72px); font-weight: var(--site-heading-weight, 800); letter-spacing: var(--site-heading-tracking, -.03em); line-height: 1; margin: 0; }
dt { font-size: 16px; font-weight: 600; }
.small .num { font-size: clamp(30px, 3.2cqi, 40px); }
.small .stat { gap: 12px; }
.centre .stat { align-items: center; text-align: center; }
.centre dt { font-weight: 500; }
/* Band: the number beside its words; on a dark section the numbers take your tints in turn */
.band { gap: 24px; }
.band .stat { align-items: center; flex-direction: row-reverse; gap: 16px; justify-content: flex-end; }
.band .num { font-size: clamp(40px, 4.4cqi, 52px); }
.band dt { font-size: 15px; font-weight: 500; line-height: 1.35; max-width: 10em; opacity: .85; }
.band.centre .stat { justify-content: center; text-align: left; }
:global(.sec.bg-dark .band .num.t1) { color: var(--site-tint-1, var(--site-primary)); }
:global(.sec.bg-dark .band .num.t2) { color: var(--site-tint-2, var(--site-primary)); }
:global(.sec.bg-dark .band .num.t3) { color: var(--site-tint-3, var(--site-primary)); }
:global(.sec.bg-dark .band .num.t4) { color: var(--site-tint-4, var(--site-primary)); }
/* One card: the numbers share it, with a thin line between each */
.panel { gap: 0; padding: 32px 0; }
.panel .stat { padding: 0 32px; }
.panel .stat + .stat { border-left: 1px solid color-mix(in srgb, currentcolor 15%, transparent); }
.cards { gap: 20px; }
.cards .stat { gap: 10px; padding: 28px 24px; }
.cards .num { font-size: clamp(40px, 4.6cqi, 60px); }
.cards.small .num { font-size: clamp(28px, 3cqi, 36px); }
.tinted .stat { box-shadow: var(--site-card-ring, none); }
.tinted .num { color: inherit; }
.tinted dt { opacity: .8; }
/* Tablets: 4 across, so a band's number sits above its words */
@container site (max-width: 900px) {
    .band .stat { align-items: center; flex-direction: column-reverse; gap: 6px; text-align: center; }
}
@container site (max-width: 600px) {
    .stats { gap: 28px 16px; grid-template-columns: repeat(var(--cols-phone), minmax(0, 1fr)); }
    .num { font-size: clamp(32px, 10cqi, 44px); }
    .small .num { font-size: clamp(26px, 8cqi, 32px); }
    dt { font-size: 15px; }
    .band { gap: 20px 10px; }
    .band .stat { align-items: center; flex-direction: column-reverse; gap: 4px; text-align: center; }
    .panel { gap: 24px 0; padding: 24px 0; }
    .panel .stat { padding: 0 18px; }
    .panel .stat:nth-child(2n + 1) { border-left: 0; }
    .cards { gap: 12px; }
    .cards .stat { padding: 20px 16px; }
    .cards .num { font-size: clamp(30px, 9cqi, 40px); }
    .band .num { font-size: 38px; }
    .band dt { font-size: 12px; }
}
</style>
