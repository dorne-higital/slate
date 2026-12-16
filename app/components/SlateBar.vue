<script setup lang="ts">
// The top bar for Slate's own pages outside the marketing site (your sites, account, admin, help, the closed home page).
// Same height, width and logo position as the marketing header (MkHeader), so the logo never moves between them.
// Whatever goes in the slot sits to the right of the logo.
</script>

<template>
    <header class="sb">
        <div class="mk-wrap sb-in">
            <NuxtLink to="/" aria-label="Slate home" class="home"><BrandMark /></NuxtLink>
            <slot />
        </div>
    </header>
</template>

<style scoped>
.sb { background: rgb(247 248 250 / 94%); backdrop-filter: blur(10px); border-bottom: 1px solid var(--line-soft); position: sticky; top: 0; z-index: 50; }
.sb-in { align-items: center; display: flex; flex-wrap: wrap; gap: 0 24px; min-height: 72px; }
.home { flex: none; text-decoration: none; }
</style>
