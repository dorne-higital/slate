<script setup lang="ts">
// A footer heading that opens and closes its section on phones (Layout › Footer on phones › Collapsed).
// On computers it looks and acts like the plain heading: the footer's own styles turn the button on for phones.
defineProps<{ on: boolean, open: boolean }>()
defineEmits<{ flip: [] }>()
</script>

<template>
    <button v-if="on" type="button" class="ft-btn" :aria-expanded="open" @click="$emit('flip')">
        <span><slot /></span>
        <svg class="ft-chev" :class="{ open }" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
    <slot v-else />
</template>

<style scoped>
.ft-btn { align-items: center; background: none; border: 0; color: inherit; display: inline-flex; font: inherit; gap: 12px; padding: 0; pointer-events: none; text-align: left; }
.ft-btn:focus-visible { outline: 2px solid currentcolor; outline-offset: 2px; }
.ft-chev { display: none; flex: none; transition: transform .2s; }
.ft-chev.open { transform: rotate(180deg); }
@media (prefers-reduced-motion: reduce) { .ft-chev { transition: none; } }
</style>
