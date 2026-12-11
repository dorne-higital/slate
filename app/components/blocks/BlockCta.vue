<script setup lang="ts">
const props = defineProps<{ style?: string, eyebrow?: string, heading?: string, text?: string, buttonLabel?: string, buttonUrl?: string }>()
const look = computed(() => choice('cta', 'style', props.style))
</script>

<template>
    <section class="blk" :class="`c-${look}`">
        <div class="blk-inner">
            <div class="box">
                <div class="words">
                    <p v-if="eyebrow" class="blk-eyebrow">{{ eyebrow }}</p>
                    <h2>{{ heading }}</h2>
                    <RichText :text="text" :full="false" class="text" />
                </div>
                <a v-if="buttonLabel" class="blk-btn" :class="{ outline: look === 'row' }" :href="buttonUrl || '#'">{{ buttonLabel }}</a>
            </div>
        </div>
    </section>
</template>

<style scoped>
.box { align-items: center; display: flex; flex-direction: column; gap: 18px; text-align: center; }
.words { align-items: center; display: flex; flex-direction: column; gap: 18px; }
:deep(.text) { max-width: 36em; opacity: .9; }
.box .blk-btn { align-self: center; }
.c-band { background: var(--site-dark); color: var(--site-on-dark); }
.c-band h2, .c-band .blk-eyebrow { color: var(--site-on-dark); }
.c-card .box { background: var(--site-surface); border-radius: calc(var(--site-card-radius) * 2); padding: 56px 32px; }
.c-row .box { flex-direction: row; flex-wrap: wrap; gap: 20px 32px; justify-content: space-between; text-align: left; }
.c-row .words { align-items: flex-start; gap: 14px; }
.c-row .box .blk-btn { align-self: center; box-shadow: inset 0 0 0 1.5px currentcolor; color: var(--site-heading); }
/* Main colour card: a rounded panel inside the page width, words left, a white button right */
.c-colourCard .box { background: var(--theme-primary); border-radius: min(40px, calc(var(--site-card-radius) * 5)); color: var(--theme-primary-text); flex-direction: row; flex-wrap: wrap; gap: 24px 40px; justify-content: space-between; padding: clamp(32px, 5vw, 56px) clamp(24px, 5vw, 64px); text-align: left; }
.c-colourCard .words { align-items: flex-start; flex: 1 1 360px; gap: 14px; }
.c-colourCard h2, .c-colourCard .blk-eyebrow, .c-colourCard :deep(.text) { color: var(--theme-primary-text); }
.c-colourCard :deep(.text) { opacity: 1; }
.c-colourCard .box .blk-btn { background: #fff; color: var(--site-primary-on-white, var(--theme-primary)); flex: none; }
.c-colourCard .box .blk-btn:hover { background: var(--site-dark); box-shadow: var(--btn-hover-shadow, 0 0 #0000); color: var(--site-on-dark); }
@media (max-width: 700px) { .c-colourCard .box { align-items: flex-start; flex-direction: column; } .c-colourCard .words { flex: none; } .c-colourCard .box .blk-btn { align-self: flex-start; } }
@media (max-width: 700px) { .c-row .box { align-items: flex-start; flex-direction: column; } .c-row .box .blk-btn { align-self: flex-start; } }
</style>
