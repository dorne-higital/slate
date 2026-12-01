<script setup lang="ts">
const props = defineProps<{ align?: string, size?: string, eyebrow?: string, heading?: string, body?: string }>()
const large = computed(() => choice('text', 'size', props.size) === 'large')
const paras = computed(() => richParagraphs(props.body))
const centre = computed(() => choice('text', 'align', props.align) === 'centre')
</script>

<template>
    <section class="blk">
        <div class="blk-inner narrow" :class="{ centre, large }">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" :centre="centre" />
            <template v-for="(p, i) in paras" :key="i">
                <h3 v-if="p.kind === 'h'" class="blk-h3">{{ p.text }}</h3>
                <p v-else>{{ p.text }}</p>
            </template>
        </div>
    </section>
</template>

<style scoped>
.narrow { max-width: 820px; }
.centre { align-items: center; text-align: center; }
p { white-space: pre-line; }
.large { max-width: 1060px; }
.large p { color: var(--site-heading); font-family: var(--site-heading-font); font-size: clamp(20px, 2.2vw, 26px); line-height: 1.4; max-width: none; }
</style>
