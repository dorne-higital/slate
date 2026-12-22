<script setup lang="ts">
// The small footer for slatecms.co.uk while it's enquiry-led: the landing page, the guides, privacy and terms
const year = new Date().getFullYear()
</script>

<template>
    <footer class="sf">
        <div class="mk-wrap sf-in">
            <span>© {{ year }} Slate</span>
            <nav aria-label="Footer">
                <NuxtLink to="/guides">Guides</NuxtLink>
                <NuxtLink to="/help">Help centre</NuxtLink>
                <NuxtLink to="/privacy">Privacy</NuxtLink>
                <NuxtLink to="/terms">Terms</NuxtLink>
                <a :href="`mailto:${LEGAL.email}`">{{ LEGAL.email }}</a>
            </nav>
        </div>
    </footer>
</template>

<style scoped>
.sf { border-top: 1px solid var(--line-soft); color: var(--text-muted); font-size: 15px; }
.sf-in { align-items: center; display: flex; flex-wrap: wrap; gap: 12px 24px; justify-content: space-between; padding-bottom: 28px; padding-top: 28px; }
nav { display: flex; flex-wrap: wrap; gap: 8px 22px; }
a { color: inherit; text-decoration: none; }
a:hover { color: var(--quarry); text-decoration: underline; text-underline-offset: 3px; }
</style>
