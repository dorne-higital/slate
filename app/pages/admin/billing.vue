<script setup lang="ts">
// Admin › Billing is now Admin › Clients. Old links (?site=…) go straight to that client.
const route = useRoute()
const site = typeof route.query.site === 'string' && route.query.site ? route.query.site : ''
await navigateTo(site ? `/admin/clients/${site}` : '/admin/clients', { replace: true, redirectCode: 301 })
</script>

<template>
    <div />
</template>
