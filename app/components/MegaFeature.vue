<script setup lang="ts">
// Menus › Feature in the dropdown: a picture with a heading, a line and a button, on the right of a Mega dropdown
// (under the links on phones). The whole card is the link. `preview` makes it inert, as in the Menus editor.
const props = defineProps<{ feature: MenuFeature, preview?: boolean }>()
const emit = defineEmits<{ go: [] }>()
const nuxtLink = resolveComponent('NuxtLink')
const internal = computed(() => props.feature.url.startsWith('/'))
const tag = computed(() => props.preview || !props.feature.url ? 'div' : internal.value ? nuxtLink : 'a')
const attrs = computed(() => props.preview || !props.feature.url ? {} : internal.value ? { to: props.feature.url } : { href: props.feature.url })
</script>

<template>
    <component :is="tag" v-bind="attrs" class="mf" :class="{ linked: !preview && !!feature.url, 'no-img': !feature.image }" @click="emit('go')">
        <img v-if="feature.image" :src="feature.image" :alt="feature.imageAlt" class="mf-img" loading="lazy">
        <span class="mf-body">
            <b v-if="feature.title" class="mf-title">{{ feature.title }}</b>
            <span v-if="feature.text" class="mf-text">{{ feature.text }}</span>
            <span v-if="feature.label && feature.url" class="mf-btn">{{ feature.label }} <span aria-hidden="true">→</span></span>
        </span>
    </component>
</template>

<style scoped>
.mf { background: var(--site-surface); border-radius: var(--site-card-radius, 10px); color: var(--site-heading); display: flex; flex: 0 0 340px; flex-direction: column; overflow: hidden; text-decoration: none; }
.mf-img { aspect-ratio: 2 / 1; display: block; object-fit: cover; transition: transform .3s ease; width: 100%; }
.mf-body { display: flex; flex-direction: column; gap: 6px; padding: 16px 18px 18px; }
.mf-title { font-family: var(--site-heading-font); font-size: 18px; font-weight: var(--site-heading-weight, 800); line-height: 1.2; }
.mf-text { color: var(--site-text); font-size: 14px; line-height: 1.45; }
.mf-btn { color: var(--site-primary); font-size: 14px; font-weight: 700; margin-top: 4px; }
.mf.linked { cursor: pointer; }
.mf.linked:hover .mf-img { transform: scale(1.03); }
.mf.linked:hover .mf-btn { text-decoration: underline; text-underline-offset: 4px; }
.mf.linked:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 3px; }
.mf.no-img .mf-body { padding-top: 18px; }
@media (prefers-reduced-motion: reduce) { .mf-img { transition: none; } .mf.linked:hover .mf-img { transform: none; } }
/* Phones: full width, picture beside the words */
@container page (max-width: 720px) {
    .mf { flex: none; flex-direction: row; }
    .mf-img { aspect-ratio: 1; flex: 0 0 34%; width: 34%; }
    .mf-body { gap: 4px; padding: 12px 14px; }
    .mf-title { font-size: 16px; }
    .mf-text { font-size: 13px; }
}
</style>
