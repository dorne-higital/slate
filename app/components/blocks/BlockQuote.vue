<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, text?: string, byline?: string, style?: string, tint?: string }>()
const card = computed(() => choice('quote', 'style', props.style) === 'card')
</script>

<template>
    <section class="blk">
        <figure v-if="card" class="blk-inner big">
            <div class="qcard" :class="tintClass(0, tint)">
                <p v-if="eyebrow" class="blk-eyebrow qlabel"><EyebrowText :text="eyebrow" /></p>
                <blockquote><MarkText :text="text" /></blockquote>
                <figcaption v-if="byline">— {{ byline }}</figcaption>
            </div>
        </figure>
        <figure v-else class="blk-inner big">
            <p v-if="eyebrow" class="blk-eyebrow"><EyebrowText :text="eyebrow" /></p>
            <blockquote><MarkText :text="text" /></blockquote>
            <figcaption v-if="byline" class="blk-muted">— {{ byline }}</figcaption>
        </figure>
    </section>
</template>

<style scoped>
.big { margin: 0 auto; max-width: 1000px; }
blockquote { color: var(--site-heading); font-family: var(--site-heading-font); font-size: clamp(28px, 4.4cqi, 52px); font-weight: var(--site-heading-weight, 800); letter-spacing: var(--site-heading-tracking, -.03em); line-height: 1.15; margin: 0; text-transform: var(--site-heading-case, none); }
figcaption { font-size: 17px; font-weight: 600; }
/* Card: a tinted, outlined panel with its label at the top */
.qcard { border: var(--site-card-border, 0); border-radius: calc(var(--site-card-radius) + 10px); box-shadow: var(--site-card-ring, none); display: flex; flex-direction: column; gap: 18px; padding: clamp(28px, 5cqi, 56px); }
.qcard blockquote { color: inherit; font-size: clamp(26px, 3.6cqi, 44px); }
.qcard .qlabel { color: inherit; }
</style>
