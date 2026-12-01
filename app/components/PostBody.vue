<script setup lang="ts">
defineProps<{ body: string }>()
</script>

<template>
    <div class="post-body">
        <RichText :text="body" :top="2" />
    </div>
</template>

<style scoped>
.post-body { display: flex; flex-direction: column; font-size: 18px; gap: 20px; line-height: 1.7; }
.post-body :deep(h2), .post-body :deep(h3) { color: var(--site-heading); font-family: var(--site-heading-font); font-size: 26px; line-height: 1.2; margin: 16px 0 0; }
.post-body :deep(h3) { font-size: 21px; }
.post-body :deep(p) { margin: 0; }
.post-body :deep(a) { color: inherit; text-decoration: underline; text-underline-offset: 3px; }
.post-body :deep(ul), .post-body :deep(ol) { display: flex; flex-direction: column; gap: 8px; margin: 0; padding-left: 24px; }
</style>
