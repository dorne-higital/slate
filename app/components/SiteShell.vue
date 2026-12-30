<script setup lang="ts">
// The frame around every public page of a client site: theme, fonts, header and footer.
const props = defineProps<{
    site: { name: string, showcase?: { slug: string, makeItYours: string } | null, theme: SiteTheme, integrations?: SiteIntegrations, socials?: SiteSocials, business?: BusinessDetails, address?: string, customers?: { signIn: 'link' | 'button' | 'none', prefill: boolean } | null }
    menus: { header: MenuItem[], footer: MenuItem[], legal: MenuItem[] }
}>()
useHead(() => ({ link: [{ rel: 'stylesheet', href: themeFontsHref(props.site.theme) }] }))
useHead(() => ({ link: props.site.theme?.favicon ? [{ rel: 'icon', href: props.site.theme.favicon }] : [] }))
const themeVars = computed(() => siteThemeVars(props.site.theme))
// Header over the page, or none: the first section starts at the very top (see .header-overlay in blocks.css)
const headerMode = computed(() => props.site.theme?.headerMode ?? 'normal')
const shellStyle = computed(() => ({ ...themeVars.value, '--site-header-h': props.site.theme?.headerStyle === 'centred' ? '104px' : '72px' }))
const integrations = computed(() => props.site.integrations ?? {})
provide('siteIntegrations', integrations)
provide('siteSocials', computed(() => props.site.socials ?? {}))
// Settings › Business details: Contact blocks fill empty fields from these, and the footer can show them
const business = computed(() => props.site.business ?? cleanBusinessDetails({}))
provide('siteBusiness', business)
provide('siteName', computed(() => props.site.name))
// Customer accounts: forms fill in a signed-in customer's details (BlockForm)
provide('siteCustomers', computed(() => props.site.customers ?? null))
// Tell search engines who and where the business is, and when it's open. The address goes in parts, so the town is the town
function postalAddress(p: AddressParts) {
    return { '@type': 'PostalAddress', ...(p.street ? { streetAddress: p.street.split('\n').join(', ') } : {}), ...(p.town ? { addressLocality: p.town } : {}), ...(p.postcode ? { postalCode: p.postcode } : {}) }
}
useHead(() => {
    const b = business.value
    if (!b.address && !b.phone) return {}
    const ld = {
        '@context': 'https://schema.org',
        '@type': 'LocalBusiness',
        'name': props.site.name,
        ...(props.site.address ? { url: `https://${props.site.address}` } : {}),
        ...(b.phone ? { telephone: b.phone } : {}),
        ...(b.email ? { email: b.email } : {}),
        ...(b.address ? { address: postalAddress(addressParts(b)) } : {}),
        ...(Object.keys(b.hours).length ? { openingHoursSpecification: openingHoursSpec(b.hours) } : {})
    }
    return { script: [{ key: 'ld-business', type: 'application/ld+json', innerHTML: JSON.stringify(ld).replace(/</g, '\\u003c') }] }
})
const tracking = ref<{ reopen: () => void } | null>(null)
const hasCookies = computed(() => !!(integrations.value.ga4 || integrations.value.metaPixel))
// Search engine ownership checks and Safari's Smart App Banner. Every value was format-checked on save.
useHead(() => {
    const i = integrations.value
    return {
        meta: [
            ...(i.googleVerify ? [{ key: 'google-verify', name: 'google-site-verification', content: i.googleVerify }] : []),
            ...(i.bingVerify ? [{ key: 'bing-verify', name: 'msvalidate.01', content: i.bingVerify }] : []),
            ...(i.iosAppBanner ? [{ key: 'apple-itunes-app', name: 'apple-itunes-app', content: `app-id=${i.iosAppBanner}` }] : [])
        ]
    }
})
</script>

<template>
    <div class="site page-area" :class="`header-${headerMode}`" :style="shellStyle">
        <SiteHeader v-if="headerMode !== 'hidden'" :name="site.name" :items="menus.header" :theme="site.theme" :socials="site.socials" :account="site.customers" />
        <main class="blocks-area">
            <slot />
        </main>
        <SiteFooter :name="site.name" :items="menus.footer" :legal="menus.legal" :theme="site.theme" :socials="site.socials" :business="business" :cookie-settings="hasCookies" @cookie-settings="tracking?.reopen()" />
        <SiteTracking ref="tracking" :integrations="integrations" />
        <SiteWhatsApp v-if="integrations.whatsapp" :number="integrations.whatsapp" :name="site.name" />
        <SiteDemoBadge v-if="site.showcase" :make-it-yours="site.showcase.makeItYours" />
    </div>
</template>

<style scoped>
.site { background: var(--site-bg); color: var(--site-text); display: flex; flex-direction: column; font-family: var(--site-body-font); min-height: 100vh; }
main { flex: 1; }
</style>
