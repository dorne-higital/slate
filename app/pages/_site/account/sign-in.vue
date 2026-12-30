<script setup lang="ts">
// The emailed sign-in link opens this address. It goes straight on to the route that signs them in and takes them to
// their account (links already sent point here, so it stays). Without its code, it says what to do
definePageMeta({ layout: false })
const route = useRoute()
const token = String(route.query.t ?? '')
if (token) await navigateTo(`/api/public/account/link?t=${encodeURIComponent(token)}`, { external: true, redirectCode: 302 })
const fetcher = useRequestFetch()
if (import.meta.server) useRequestEvent()!.node.res.setHeader('cache-control', 'private, no-store')
const { data } = await useAsyncData('account-signin-shell', () => fetcher('/api/public/page', { query: { path: '/account/sign-in' } }))
if (!data.value) throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
const on = computed(() => !!data.value?.site.customers)
if (import.meta.server && !on.value) setResponseStatus(useRequestEvent()!, 404)
useSiteSeo(() => data.value
    ? { title: `Sign in | ${data.value.site.name}`, shortTitle: 'Sign in', description: '', image: '', url: `https://${data.value.site.address}/account/sign-in`, siteName: data.value.site.name, noIndex: true }
    : null)
provide('siteForms', computed(() => data.value?.forms ?? {}))
</script>

<template>
    <SiteShell v-if="data" :site="data.site" :menus="data.menus">
        <BlockRenderer v-if="!on" :blocks="data.page.blocks" />
        <section v-else class="acct">
            <div class="acct-card">
                <p class="acct-eyebrow">Your account</p>
                <h1>Sign in to {{ data.site.name }}</h1>
                <p class="acct-error" role="alert">This link is missing its code. Open it again from your email, or ask for a new one.</p>
                <NuxtLink to="/account" class="blk-btn">Ask for a new link</NuxtLink>
            </div>
        </section>
    </SiteShell>
</template>

<style scoped>
.acct { background: var(--site-bg); color: var(--site-text); padding: 56px 20px 80px; }
.acct-card { background: var(--site-surface); border-radius: min(var(--site-radius), 18px); display: grid; gap: 14px; justify-items: start; margin: 0 auto; max-width: 480px; padding: 28px 24px; }
.acct h1 { color: var(--site-heading); font-family: var(--site-heading-font); font-size: clamp(26px, 4vw, 34px); line-height: 1.15; margin: 0; }
.acct-eyebrow { color: var(--site-primary-ink, var(--site-primary)); font-size: 13px; font-weight: 700; letter-spacing: .08em; margin: 0; text-transform: uppercase; }
.acct-muted { color: var(--site-muted); margin: 0; }
.acct-error { color: #b42318; font-weight: 600; margin: 0; }
</style>
