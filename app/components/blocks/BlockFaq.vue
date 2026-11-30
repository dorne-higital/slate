<script setup lang="ts">
defineProps<{ eyebrow?: string, heading?: string, items?: { question?: string, answer?: string }[] }>()
</script>

<template>
    <section class="blk">
        <div class="blk-inner narrow">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" />
            <div class="list">
                <details v-for="(item, i) in items" :key="i">
                    <summary>{{ item.question }}</summary>
                    <p v-for="(p, j) in paragraphs(item.answer)" :key="j" class="blk-muted">{{ p }}</p>
                </details>
            </div>
        </div>
    </section>
</template>

<style scoped>
.narrow { max-width: 820px; }
.list { border-top: 1px solid color-mix(in srgb, currentcolor 15%, transparent); }
details { border-bottom: 1px solid color-mix(in srgb, currentcolor 15%, transparent); }
/* The padding sits on the summary so the whole row is tappable */
summary { cursor: pointer; font-size: 18px; font-weight: 700; padding: 18px 0; }
details p { margin: -6px 0 18px; }
</style>
