<script setup lang="ts">
// What sits right of the logo on the enquiry-led slatecms.co.uk: Guides, Help, then sign in (or your sites)
const { me } = useMe()
</script>

<template>
    <nav class="sl" aria-label="Main">
        <NuxtLink to="/guides" class="lk">Guides</NuxtLink>
        <NuxtLink to="/help" class="lk">Help</NuxtLink>
        <NuxtLink v-if="me" to="/sites" class="btn btn-ghost btn-sm">Your sites</NuxtLink>
        <NuxtLink v-else to="/login" class="btn btn-ghost btn-sm">Sign in</NuxtLink>
    </nav>
</template>

<style scoped>
.sl { align-items: center; display: flex; gap: 20px; margin-left: auto; }
.lk { color: var(--quarry); font-weight: 600; text-decoration: none; }
.lk:hover, .lk.router-link-active { text-decoration: underline; text-underline-offset: 4px; }
</style>
