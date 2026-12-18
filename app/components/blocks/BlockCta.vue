<script setup lang="ts">
const props = defineProps<{ style?: string, eyebrow?: string, heading?: string, text?: string, buttonLabel?: string, buttonUrl?: string, button2Label?: string, button2Url?: string }>()
const look = computed(() => choice('cta', 'style', props.style))
</script>

<template>
    <section class="blk" :class="`c-${look}`">
        <div class="blk-inner">
            <div class="box" :class="{ 'on-colour': look === 'colourCard' }">
                <div class="words">
                    <p v-if="eyebrow" class="blk-eyebrow"><EyebrowText :text="eyebrow" /></p>
                    <h2><MarkText :text="heading" /></h2>
                    <RichText :text="text" :full="false" class="text" />
                </div>
                <!-- With a second button both sit together; with one, the markup is as it always was -->
                <div v-if="button2Label" class="btns">
                    <a v-if="buttonLabel" class="blk-btn" :class="{ outline: look === 'row' }" :href="buttonUrl || '#'">{{ buttonLabel }}</a>
                    <a class="blk-btn outline" :href="button2Url || '#'">{{ button2Label }}</a>
                </div>
                <a v-else-if="buttonLabel" class="blk-btn" :class="{ outline: look === 'row' }" :href="buttonUrl || '#'">{{ buttonLabel }}</a>
            </div>
        </div>
    </section>
</template>

<style scoped>
.box { align-items: center; display: flex; flex-direction: column; gap: 18px; text-align: center; }
.words { align-items: center; display: flex; flex-direction: column; gap: 18px; }
:deep(.text) { max-width: 36em; opacity: .9; }
.box .blk-btn { align-self: center; }
.btns { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; }
.box .btns .blk-btn { align-self: auto; }
.c-row .btns, .c-colourCard .btns { justify-content: flex-start; }
.c-band { background: var(--site-dark); color: var(--site-on-dark); }
.c-band h2, .c-band .blk-eyebrow { color: var(--site-on-dark); }
.c-card .box { background: var(--site-surface); border-radius: calc(var(--site-card-radius) * 2); padding: 56px 32px; }
.c-row .box { flex-direction: row; flex-wrap: wrap; gap: 20px 32px; justify-content: space-between; text-align: left; }
.c-row .words { align-items: flex-start; gap: 14px; }
.c-row .box .blk-btn { align-self: center; }
/* Main colour card: a rounded panel inside the page width, words left, a white button right */
.c-colourCard .box { background: var(--theme-primary); border-radius: min(40px, calc(var(--site-card-radius) * 5)); color: var(--theme-primary-text); flex-direction: row; flex-wrap: wrap; gap: 24px 40px; justify-content: space-between; padding: clamp(32px, 5cqi, 56px) clamp(24px, 5cqi, 64px); text-align: left; }
.c-colourCard .words { align-items: flex-start; flex: 1 1 360px; gap: 14px; }
.c-colourCard h2, .c-colourCard .blk-eyebrow, .c-colourCard :deep(.text) { color: var(--theme-primary-text); }
.c-colourCard :deep(.text) { opacity: 1; }
.c-colourCard .box .blk-btn { flex: none; }
@container site (max-width: 700px) { .c-colourCard .box { align-items: flex-start; flex-direction: column; } .c-colourCard .words { flex: none; } .c-colourCard .box .blk-btn { align-self: flex-start; } }
/* Split: a dark band, a big heading and words on the left, buttons on the right, lined up at the bottom */
.c-split { --site-heading: var(--site-on-dark); --site-mark: var(--site-mark-dark); --site-mark-ink: var(--site-mark-dark-ink); --btn-outline: var(--site-on-dark); --btn-outline-hover-text: var(--site-on-dark); --btn-outline-hover-bg: color-mix(in srgb, var(--site-on-dark) 12%, transparent); background: var(--site-dark); color: var(--site-on-dark); }
.c-split .box { align-items: end; display: grid; gap: 24px 40px; grid-template-columns: minmax(0, 1.2fr) auto; text-align: left; }
.c-split .words { align-items: flex-start; gap: 20px; }
.c-split h2 { font-size: clamp(40px, 6.4cqi, 76px); line-height: var(--site-h2-leading, 1.05); }
.c-split .blk-eyebrow { color: var(--site-on-dark); }
.c-split :deep(.text) { font-size: 19px; max-width: 520px; opacity: .8; }
.c-split .btns { justify-content: flex-end; }
.c-split .box > .blk-btn { align-self: end; }
@container site (max-width: 700px) { .c-split .box { grid-template-columns: minmax(0, 1fr); } .c-split .btns { justify-content: flex-start; } .c-split .btns .blk-btn { flex: 1 1 100%; text-align: center; } }
@container site (max-width: 700px) { .c-row .box { align-items: flex-start; flex-direction: column; } .c-row .box .blk-btn { align-self: flex-start; } }
</style>
