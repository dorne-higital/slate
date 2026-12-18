<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, align?: string, size?: string, style?: string, items?: { value?: string, label?: string }[] }>()
const band = computed(() => choice('stats', 'style', props.style) === 'band')
const centre = computed(() => choice('stats', 'align', props.align) === 'centre')
const small = computed(() => choice('stats', 'size', props.size) === 'small')
// Up to 4 a row on tablets and computers, 2 on phones (fewer when there are fewer numbers)
const cols = computed(() => ({ '--cols': Math.max(1, Math.min(props.items?.length ?? 1, 4)), '--cols-phone': Math.max(1, Math.min(props.items?.length ?? 1, 2)) }))
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" :centre="centre" />
            <dl class="stats" :class="{ centre, small, band }" :style="cols">
                <div v-for="(s, i) in items" :key="i" class="stat">
                    <dt class="blk-muted">{{ s.label }}</dt>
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
    .band .num { font-size: 38px; }
    .band dt { font-size: 12px; }
}
</style>
