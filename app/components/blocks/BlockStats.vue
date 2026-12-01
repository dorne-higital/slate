<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, align?: string, size?: string, items?: { value?: string, label?: string }[] }>()
const centre = computed(() => choice('stats', 'align', props.align) === 'centre')
const small = computed(() => choice('stats', 'size', props.size) === 'small')
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" :centre="centre" />
            <dl class="stats" :class="{ centre, small }">
                <div v-for="(s, i) in items" :key="i" class="stat">
                    <dt class="blk-muted">{{ s.label }}</dt>
                    <dd class="num">{{ s.value }}</dd>
                </div>
            </dl>
        </div>
    </section>
</template>

<style scoped>
.stats { display: grid; gap: 32px; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); margin: 0; }
.stat { display: flex; flex-direction: column-reverse; gap: 6px; }
.num { color: var(--site-primary); font-family: var(--site-heading-font); font-size: clamp(44px, 6vw, 72px); font-weight: var(--site-heading-weight, 800); letter-spacing: var(--site-heading-tracking, -.03em); line-height: 1; margin: 0; }
dt { font-size: 16px; font-weight: 600; }
.small .num { font-size: clamp(30px, 3.2vw, 40px); }
.small .stat { gap: 12px; }
.centre .stat { align-items: center; text-align: center; }
.centre dt { font-weight: 500; }
</style>
