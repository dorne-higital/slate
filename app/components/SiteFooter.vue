<script setup lang="ts">
const props = defineProps<{ name: string, items: MenuItem[], legal: MenuItem[], preview?: boolean, cookieSettings?: boolean, theme?: SiteTheme | null, socials?: SiteSocials | null, business?: BusinessDetails }>()
const t = computed(() => ({ ...DEFAULT_THEME, ...props.theme }))
// Columns style: top-level footer items are headings, their children the links underneath
const columns = computed(() => menuTree(props.items))
defineEmits<{ cookieSettings: [] }>()
const year = new Date().getFullYear()
// "Find us, links and hours": three columns from Settings › Business details and the footer menu
const threeCols = computed(() => t.value.footerStyle === 'details')
// "Centred rows": badges (or the logo), the links, then the copyright and legal links, each row centred
const rows = computed(() => t.value.footerStyle === 'rows')
const badges = computed(() => (rows.value ? t.value.footerBadges ?? [] : []))
const hoursTable = computed(() => hoursRows(props.business?.hours ?? {}))
const addressLines = computed(() => (props.business?.address ? props.business.address.split('\n') : []))
// How many of the three columns have something in them, so the footer can balance what's there
const colCount = computed(() => 1 + (props.items.length ? 1 : 0) + (hoursTable.value.length ? 1 : 0))
// Business details from Settings, when Layout › Footer says to show them
const details = computed(() => {
    const b = props.business
    if (!t.value.footerDetails || !b || threeCols.value) return null
    const d = { address: b.address ? b.address.split('\n') : [], phone: b.phone, tel: b.phone.replace(/[^\d+]/g, ''), email: b.email, hours: hoursLines(b.hours), note: b.hoursNote }
    return d.address.length || d.phone || d.email || d.hours.length ? d : null
})
// Layout › Footer on phones › Collapsed: each heading opens its section on phones (computers show everything)
const acc = computed(() => t.value.footerPhone === 'collapsed')
const opened = ref(new Set<string>())
const isOpen = (k: string) => opened.value.has(k)
function flip(k: string) {
    const s = new Set(opened.value)
    if (s.has(k)) s.delete(k)
    else s.add(k)
    opened.value = s
}
const shut = (k: string) => acc.value && !isOpen(k)
// On a dark or coloured footer, use the light version of the logo if there is one
const logo = computed(() => t.value.footerLogo || (isDarkChoice(t.value, t.value.footerColour) && t.value.logoOnDark) || t.value.logo)
</script>

<template>
    <footer class="sf" :class="[`style-${t.footerStyle}`, { acc, 'logo-top': t.footerPhoneLogo === 'top' }]">
        <div class="sf-inner">
            <!-- Layout › On phones › Logo on phones: the three-column footer has no logo of its own, so phones get one here -->
            <div v-if="threeCols && t.footerPhoneLogo === 'top'" class="sf-phone-logo">
                <img v-if="logo" :src="logo" :alt="name" class="sf-logo">
                <b v-else class="sf-name">{{ name }}</b>
            </div>
            <div v-if="threeCols" class="sf-three" :class="`cols-${colCount}`">
                <div class="sf-c" :class="{ shut: shut('find') }">
                    <h2 class="sf-h"><FooterToggle :on="acc" :open="isOpen('find')" @flip="flip('find')">Where to find us</FooterToggle></h2>
                    <address class="sf-addr">
                        <span>{{ name }}</span>
                        <span v-for="(l, i) in addressLines" :key="i">{{ l }}</span>
                        <a v-if="business?.phone" :href="preview ? undefined : `tel:${business.phone.replace(/[^\d+]/g, '')}`">{{ business.phone }}</a>
                        <a v-if="business?.email" :href="preview ? undefined : `mailto:${business.email}`">{{ business.email }}</a>
                    </address>
                    <SocialIcons :socials="socials" :preview="preview" />
                </div>
                <nav v-if="items.length" class="sf-c" :class="{ shut: shut('links') }" aria-label="Footer">
                    <h2 class="sf-h"><FooterToggle :on="acc" :open="isOpen('links')" @flip="flip('links')">Useful links</FooterToggle></h2>
                    <template v-for="item in items" :key="item.id">
                        <span v-if="preview">{{ item.label }}</span>
                        <a v-else :href="item.url" :target="item.newTab ? '_blank' : undefined" :rel="item.newTab ? 'noopener' : undefined">{{ item.label }}</a>
                    </template>
                </nav>
                <div v-if="hoursTable.length" class="sf-c" :class="{ shut: shut('hours') }">
                    <h2 class="sf-h"><FooterToggle :on="acc" :open="isOpen('hours')" @flip="flip('hours')">Opening hours</FooterToggle></h2>
                    <dl class="sf-hours">
                        <div v-for="r in hoursTable" :key="r.days"><dt>{{ r.days }}</dt><dd>{{ r.time }}</dd></div>
                    </dl>
                    <span v-if="business?.hoursNote" class="sf-note">{{ business.hoursNote }}</span>
                </div>
            </div>
            <div v-else-if="rows" class="sf-rows">
                <ul v-if="badges.length" class="sf-badges">
                    <li v-for="(b, i) in badges" :key="i">
                        <a v-if="b.url && !preview" :href="b.url" target="_blank" rel="noopener"><img :src="b.image" :alt="b.name" loading="lazy"></a>
                        <img v-else :src="b.image" :alt="b.name" loading="lazy">
                    </li>
                </ul>
                <template v-else>
                    <img v-if="logo" :src="logo" :alt="name" class="sf-logo">
                    <b v-else class="sf-name">{{ name }}</b>
                </template>
                <SocialIcons :socials="socials" :preview="preview" />
                <div v-if="details" class="sf-details">
                    <address v-if="details.address.length || details.phone || details.email" class="sf-addr">
                        <span v-if="details.address.length">{{ details.address.join(', ') }}</span>
                        <span><a v-if="details.phone" :href="preview ? undefined : `tel:${details.tel}`">{{ details.phone }}</a><template v-if="details.phone && details.email"> · </template><a v-if="details.email" :href="preview ? undefined : `mailto:${details.email}`">{{ details.email }}</a></span>
                    </address>
                </div>
                <nav v-if="items.length" aria-label="Footer" class="sf-links">
                    <template v-for="item in items" :key="item.id">
                        <span v-if="preview">{{ item.label }}</span>
                        <a v-else :href="item.url" :target="item.newTab ? '_blank' : undefined" :rel="item.newTab ? 'noopener' : undefined">{{ item.label }}</a>
                    </template>
                </nav>
            </div>
            <div v-else class="sf-top">
                <div class="sf-brand">
                    <img v-if="logo" :src="logo" :alt="name" class="sf-logo">
                    <b v-else class="sf-name">{{ name }}</b>
                    <SocialIcons :socials="socials" :preview="preview" />
                </div>
                <div v-if="details" class="sf-details">
                    <div v-if="details.address.length || details.phone || details.email" class="sf-col" :class="{ shut: shut('find') }">
                        <span class="sf-col-title"><FooterToggle :on="acc" :open="isOpen('find')" @flip="flip('find')">Find us</FooterToggle></span>
                        <address class="sf-addr">
                            <span v-for="(l, i) in details.address" :key="i">{{ l }}</span>
                            <a v-if="details.phone" :href="preview ? undefined : `tel:${details.tel}`">{{ details.phone }}</a>
                            <a v-if="details.email" :href="preview ? undefined : `mailto:${details.email}`">{{ details.email }}</a>
                        </address>
                    </div>
                    <div v-if="details.hours.length" class="sf-col" :class="{ shut: shut('hours') }">
                        <span class="sf-col-title"><FooterToggle :on="acc" :open="isOpen('hours')" @flip="flip('hours')">Opening hours</FooterToggle></span>
                        <span v-for="(l, i) in details.hours" :key="i">{{ l }}</span>
                        <span v-if="details.note" class="sf-note">{{ details.note }}</span>
                    </div>
                </div>
                <nav v-if="items.length && t.footerStyle === 'columns'" aria-label="Footer" class="sf-cols">
                    <div v-for="col in columns" :key="col.id" class="sf-col" :class="{ shut: col.children.length > 0 && shut(col.id) }">
                        <span v-if="acc && col.children.length" class="sf-col-title"><FooterToggle :on="acc" :open="isOpen(col.id)" @flip="flip(col.id)">{{ col.label }}</FooterToggle></span>
                        <span v-else-if="preview || !col.url" class="sf-col-title">{{ col.label }}</span>
                        <a v-else :href="col.url" class="sf-col-title">{{ col.label }}</a>
                        <template v-if="acc && col.children.length && col.url">
                            <span v-if="preview" class="sf-acc-page">{{ col.label }}</span>
                            <a v-else :href="col.url" class="sf-acc-page">{{ col.label }}</a>
                        </template>
                        <template v-for="child in col.children" :key="child.id">
                            <span v-if="preview">{{ child.label }}</span>
                            <a v-else :href="child.url" :target="child.newTab ? '_blank' : undefined" :rel="child.newTab ? 'noopener' : undefined">{{ child.label }}</a>
                        </template>
                    </div>
                </nav>
                <nav v-else-if="items.length" aria-label="Footer" class="sf-links">
                    <template v-for="item in items" :key="item.id">
                        <span v-if="preview">{{ item.label }}</span>
                        <a v-else :href="item.url" :target="item.newTab ? '_blank' : undefined" :rel="item.newTab ? 'noopener' : undefined">{{ item.label }}</a>
                    </template>
                </nav>
            </div>
            <div class="sf-bottom">
                <span>© {{ year }} {{ name }} · <a class="sf-made" href="https://slatecms.co.uk/?ref=footer" target="_blank" rel="noopener">Powered by Slate CMS</a></span>
                <nav v-if="legal.length || cookieSettings" aria-label="Legal" class="sf-legal">
                    <template v-for="item in legal" :key="item.id">
                        <span v-if="preview">{{ item.label }}</span>
                        <a v-else :href="item.url">{{ item.label }}</a>
                    </template>
                    <button v-if="cookieSettings && !preview" type="button" class="sf-cookie" @click="$emit('cookieSettings')">Cookie settings</button>
                </nav>
            </div>
        </div>
    </footer>
</template>

<style scoped>
.sf { background: var(--site-footer-bg, var(--site-dark)); color: var(--site-footer-text, var(--site-on-dark)); font-family: var(--site-body-font); font-size: 15px; }
.sf-inner { display: flex; flex-direction: column; gap: 28px; margin: 0 auto; max-width: var(--site-width, 1120px); padding: 48px var(--site-gutter, 24px) 32px; }
@container page (max-width: 720px) { .sf-inner { padding-left: var(--site-gutter-phone, 24px); padding-right: var(--site-gutter-phone, 24px); } }
.sf-top { display: flex; flex-wrap: wrap; gap: 24px; justify-content: space-between; }
.sf-name { font-family: var(--site-heading-font); font-size: 20px; }
.sf-links { display: flex; flex-wrap: wrap; gap: 12px 28px; }
.sf a, .sf span { color: inherit; text-decoration: none; }
.sf a:hover { text-decoration: underline; }
.sf-bottom { border-top: 1px solid currentcolor; display: flex; flex-wrap: wrap; font-size: 13px; gap: 12px 24px; justify-content: space-between; opacity: .75; padding-top: 20px; }
.sf-legal { display: flex; flex-wrap: wrap; gap: 20px; }
/* Phones: the legal links on their own line under the copyright */
@container page (max-width: 720px) { .sf-bottom { align-items: flex-start; flex-direction: column; } }
.sf-cookie { background: none; border: 0; color: inherit; cursor: pointer; font: inherit; padding: 0; }
.sf-cookie:hover { text-decoration: underline; }
.sf-brand { display: flex; flex-direction: column; gap: 12px; }
.sf-phone-logo { display: none; }
@container page (max-width: 720px) {
    .logo-top .sf-phone-logo { display: flex; justify-content: center; margin-bottom: 32px; }
    .logo-top .sf-brand { align-items: center; text-align: center; width: 100%; }
}
.sf-logo { display: block; height: var(--site-logo-height, 36px); max-width: 220px; object-fit: contain; width: auto; }
.sf-cols { display: grid; flex: 1 1 280px; gap: 24px 40px; min-width: 0; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); max-width: 720px; }
.sf-col { display: flex; flex-direction: column; gap: 10px; }
.sf-col-title { font-weight: 700; }
.sf-made { font-weight: 600; }
.sf-details { display: flex; flex-wrap: wrap; gap: 24px 48px; }
/* Three columns: find us, links, opening hours. Each is as wide as its content and they spread across the footer,
   so empty columns leave no gap: one column sits in the middle, two sit at either edge, three are spread evenly. */
.sf-three { display: flex; gap: 36px 64px; justify-content: space-between; padding: 8px 0 12px; }
.sf-c { display: flex; flex: 0 1 auto; flex-direction: column; gap: 12px; min-width: 0; }
.sf-c:has(.sf-hours) { min-width: 260px; }
.sf-three.cols-1 { justify-content: center; text-align: center; }
.sf-three.cols-1 .sf-c { align-items: center; }
@container page (max-width: 720px) {
    .sf-three { flex-direction: column; }
    .sf-three.cols-1 { text-align: left; }
    .sf-three.cols-1 .sf-c { align-items: stretch; }
    .sf-c:has(.sf-hours) { min-width: 0; }
}
.sf-h { color: inherit; font-family: var(--site-heading-font); font-size: 20px; font-weight: var(--site-heading-weight, 700); margin: 0 0 6px; }
.sf-three .sf-addr { gap: 10px; }
.sf-hours { display: flex; flex-direction: column; gap: 6px; margin: 0; }
.sf-hours div { display: flex; gap: 16px; justify-content: space-between; }
.sf-hours dd { margin: 0; text-align: right; }
.style-details .sf-bottom { opacity: 1; }
.sf-addr { display: flex; flex-direction: column; font-style: normal; gap: 4px; }
.sf-details .sf-col { gap: 6px; }
.sf-note { font-size: 13px; opacity: .8; }
/* Layout › Footer on phones › Collapsed. On computers the heading is plain text and everything shows */
.sf-acc-page { display: none; }
@container page (max-width: 720px) {
    .acc .sf-three, .acc .sf-details, .acc .sf-cols { display: flex; flex-direction: column; gap: 0; max-width: none; width: 100%; }
    .acc .sf-details, .acc .sf-cols { flex: 1 1 100%; }
    .acc .sf-c, .acc .sf-col { border-bottom: 1px solid color-mix(in srgb, currentcolor 18%, transparent); gap: 10px; padding: 0 0 14px; }
    .acc .sf-c:first-child, .acc .sf-col:first-child { border-top: 1px solid color-mix(in srgb, currentcolor 18%, transparent); }
    .acc .sf-h, .acc .sf-col-title { margin: 0; }
    .acc .shut { padding-bottom: 0; }
    .acc .shut > :not(.sf-h):not(.sf-col-title) { display: none; }
    .acc .sf-acc-page { display: block; }
    .acc :deep(.ft-btn) { cursor: pointer; justify-content: space-between; padding: 14px 0 4px; pointer-events: auto; width: 100%; }
    .acc .shut :deep(.ft-btn) { padding-bottom: 14px; }
    .acc :deep(.ft-chev) { display: block; }
}
/* Centred rows: badges or logo, links between two thin lines, then the copyright and legal links */
.sf-rows { align-items: center; display: flex; flex-direction: column; gap: 24px; text-align: center; }
.sf-badges { align-items: center; display: flex; flex-wrap: wrap; gap: 16px 24px; justify-content: center; list-style: none; margin: 0; padding: 0; }
.sf-badges img { display: block; height: 64px; max-width: 180px; object-fit: contain; width: auto; }
.sf-badges a:hover { opacity: .85; }
.sf-rows .sf-links { border-bottom: 1px solid color-mix(in srgb, currentcolor 18%, transparent); border-top: 1px solid color-mix(in srgb, currentcolor 18%, transparent); justify-content: center; padding: 24px 0; width: 100%; }
.sf-rows .sf-details { justify-content: center; }
.style-rows .sf-bottom { border-top: 0; justify-content: center; padding-top: 0; text-align: center; }
@container page (max-width: 720px) {
    .sf-badges img { height: 52px; }
    .sf-rows .sf-links { gap: 12px 20px; }
    .style-rows .sf-bottom { align-items: center; }
}
</style>
