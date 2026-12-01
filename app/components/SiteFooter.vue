<script setup lang="ts">
const props = defineProps<{ name: string, items: MenuItem[], legal: MenuItem[], preview?: boolean, cookieSettings?: boolean, theme?: SiteTheme | null, socials?: SiteSocials | null, badge?: boolean, business?: BusinessDetails }>()
const t = computed(() => ({ ...DEFAULT_THEME, ...props.theme }))
// Columns style: top-level footer items are headings, their children the links underneath
const columns = computed(() => menuTree(props.items))
defineEmits<{ cookieSettings: [] }>()
const year = new Date().getFullYear()
// Business details from Settings, when Layout › Footer says to show them
const details = computed(() => {
    const b = props.business
    if (!t.value.footerDetails || !b) return null
    const d = { address: b.address ? b.address.split('\n') : [], phone: b.phone, tel: b.phone.replace(/[^\d+]/g, ''), email: b.email, hours: hoursLines(b.hours), note: b.hoursNote }
    return d.address.length || d.phone || d.email || d.hours.length ? d : null
})
// On a dark or coloured footer, use the light version of the logo if there is one
const logo = computed(() => t.value.footerLogo || (t.value.footerColour !== 'page' && t.value.footerColour !== 'soft' && t.value.logoOnDark) || t.value.logo)
</script>

<template>
    <footer class="sf" :class="`style-${t.footerStyle}`">
        <div class="sf-inner">
            <div class="sf-top">
                <div class="sf-brand">
                    <img v-if="logo" :src="logo" :alt="name" class="sf-logo">
                    <b v-else class="sf-name">{{ name }}</b>
                    <SocialIcons :socials="socials" :preview="preview" />
                </div>
                <div v-if="details" class="sf-details">
                    <div v-if="details.address.length || details.phone || details.email" class="sf-col">
                        <span class="sf-col-title">Find us</span>
                        <address class="sf-addr">
                            <span v-for="(l, i) in details.address" :key="i">{{ l }}</span>
                            <a v-if="details.phone" :href="preview ? undefined : `tel:${details.tel}`">{{ details.phone }}</a>
                            <a v-if="details.email" :href="preview ? undefined : `mailto:${details.email}`">{{ details.email }}</a>
                        </address>
                    </div>
                    <div v-if="details.hours.length" class="sf-col">
                        <span class="sf-col-title">Opening hours</span>
                        <span v-for="(l, i) in details.hours" :key="i">{{ l }}</span>
                        <span v-if="details.note" class="sf-note">{{ details.note }}</span>
                    </div>
                </div>
                <nav v-if="items.length && t.footerStyle === 'columns'" aria-label="Footer" class="sf-cols">
                    <div v-for="col in columns" :key="col.id" class="sf-col">
                        <span v-if="preview || !col.url" class="sf-col-title">{{ col.label }}</span>
                        <a v-else :href="col.url" class="sf-col-title">{{ col.label }}</a>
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
                <span>© {{ year }} {{ name }}<template v-if="badge"> · <a class="sf-made" href="https://slatecms.co.uk/?ref=footer" target="_blank" rel="noopener">Made with Slate</a></template></span>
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
.sf-inner { display: flex; flex-direction: column; gap: 28px; margin: 0 auto; max-width: 1120px; padding: 48px 24px 32px; }
.sf-top { display: flex; flex-wrap: wrap; gap: 24px; justify-content: space-between; }
.sf-name { font-family: var(--site-heading-font); font-size: 20px; }
.sf-links { display: flex; flex-wrap: wrap; gap: 12px 28px; }
.sf a, .sf span { color: inherit; text-decoration: none; }
.sf a:hover { text-decoration: underline; }
.sf-bottom { border-top: 1px solid currentcolor; display: flex; flex-wrap: wrap; font-size: 13px; gap: 12px 24px; justify-content: space-between; opacity: .75; padding-top: 20px; }
.sf-legal { display: flex; flex-wrap: wrap; gap: 20px; }
.sf-cookie { background: none; border: 0; color: inherit; cursor: pointer; font: inherit; padding: 0; }
.sf-cookie:hover { text-decoration: underline; }
.sf-brand { display: flex; flex-direction: column; gap: 12px; }
.sf-logo { display: block; height: var(--site-logo-height, 36px); max-width: 220px; object-fit: contain; width: auto; }
.sf-cols { display: grid; flex: 1; gap: 24px 40px; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); max-width: 720px; }
.sf-col { display: flex; flex-direction: column; gap: 10px; }
.sf-col-title { font-weight: 700; }
.sf-made { font-weight: 600; }
.sf-details { display: flex; flex-wrap: wrap; gap: 24px 48px; }
.sf-addr { display: flex; flex-direction: column; font-style: normal; gap: 4px; }
.sf-details .sf-col { gap: 6px; }
.sf-note { font-size: 13px; opacity: .8; }
</style>
