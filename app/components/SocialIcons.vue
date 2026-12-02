<script setup lang="ts">
// Links to a site's social profiles as small monochrome icons (they take the surrounding text colour).
const props = defineProps<{ socials: SiteSocials | null | undefined, preview?: boolean, size?: number }>()
const NAMES: Record<SocialNetwork, string> = { facebook: 'Facebook', instagram: 'Instagram', x: 'X', linkedin: 'LinkedIn', tiktok: 'TikTok', youtube: 'YouTube', pinterest: 'Pinterest', threads: 'Threads' }
const links = computed(() => SOCIAL_NETWORKS.filter(n => props.socials?.[n]).map(n => ({ key: n, name: NAMES[n], url: props.socials![n]! })))
</script>

<template>
    <ul v-if="links.length" class="soc" aria-label="Social media">
        <li v-for="l in links" :key="l.key">
            <component :is="preview ? 'span' : 'a'" :href="preview ? undefined : l.url" :target="preview ? undefined : '_blank'" rel="noopener me" class="soc-link" :aria-label="preview ? undefined : `${l.name} (opens in a new tab)`" :title="l.name">
                <SocialGlyph :network="l.key" :size="size ?? 20" />
            </component>
        </li>
    </ul>
</template>

<style scoped>
.soc { align-items: center; display: flex; flex-wrap: wrap; gap: 6px; list-style: none; margin: 0; padding: 0; }
.soc-link { align-items: center; border-radius: 50%; color: inherit; display: inline-flex; height: 36px; justify-content: center; opacity: .85; width: 36px; }
.soc-link:hover { background: color-mix(in srgb, currentcolor 12%, transparent); opacity: 1; }
</style>
