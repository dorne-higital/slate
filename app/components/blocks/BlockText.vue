<script setup lang="ts">
const props = defineProps<{ align?: string, size?: string, eyebrow?: string, heading?: string, body?: string }>()
const large = computed(() => choice('text', 'size', props.size) === 'large')
const centre = computed(() => choice('text', 'align', props.align) === 'centre')
</script>

<template>
    <section class="blk">
        <div class="blk-inner narrow" :class="{ centre, large }">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" :centre="centre" />
            <RichText :text="body" />
        </div>
    </section>
</template>

<style scoped>
.narrow { max-width: 820px; }
.centre { align-items: center; text-align: center; }
.large { max-width: 1060px; }
.large :deep(p) { color: var(--site-heading); font-family: var(--site-heading-font); font-size: clamp(20px, 2.2cqi, 26px); line-height: 1.4; max-width: none; }
</style>
