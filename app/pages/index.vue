<script setup lang="ts">
// Slate's home page. While NUXT_PUBLIC_COMING_SOON is on, visitors get the coming-soon page;
// platform admins see the full site.
definePageMeta({ layout: false })
const { comingSoon, maintenance } = useRuntimeConfig().public
const { me, ensure } = useMe()
await ensure()
const admin = computed(() => !!me.value?.isPlatformAdmin)
// Closed for maintenance (NUXT_PUBLIC_MAINTENANCE) wins over coming soon; admins still see the real site
const closed = computed(() => maintenance && !admin.value)
const showFull = computed(() => !closed.value && (!comingSoon || admin.value))
</script>

<template>
    <NuxtLayout v-if="showFull" name="marketing">
        <MarketingHome />
    </NuxtLayout>
    <ClosedForMaintenance v-else-if="closed" />
    <ComingSoon v-else />
</template>
