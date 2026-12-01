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
@media (max-width: 700px) { .c-row .box { align-items: flex-start; flex-direction: column; } .c-row .box .blk-btn { align-self: flex-start; } }
</style>
