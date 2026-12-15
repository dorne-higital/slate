<script setup lang="ts">
// Label + heading + intro, shared by every block so they all look alike.
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, tag?: 'h1' | 'h2', centre?: boolean }>()
</script>

<template>
    <div v-if="eyebrow || heading || intro" class="blk-head" :class="{ centre }">
        <p v-if="eyebrow" class="blk-eyebrow"><EyebrowText :text="eyebrow" /></p>
        <component :is="tag ?? 'h2'" v-if="heading"><MarkText :text="heading" /></component>
        <RichText :text="intro" :full="false" class="blk-muted" />
    </div>
</template>
