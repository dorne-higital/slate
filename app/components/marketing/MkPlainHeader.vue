<script setup lang="ts">
// The small header for pages that are public before launch (help, privacy, terms): no links to unreleased pages.
</script>

<template>
    <SlateBar>
        <nav aria-label="Help and legal" class="links">
            <NuxtLink to="/help">Help</NuxtLink>
            <NuxtLink to="/privacy">Privacy</NuxtLink>
            <NuxtLink to="/terms">Terms</NuxtLink>
        </nav>
    </SlateBar>
</template>

<style scoped>
.links { display: flex; gap: 18px; margin-left: auto; }
.links a { color: var(--text-body); font-weight: 600; text-decoration: none; }
.links a.router-link-active { color: var(--quarry); text-decoration: underline; }
</style>
