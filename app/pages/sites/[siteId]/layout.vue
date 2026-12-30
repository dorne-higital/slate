<script setup lang="ts">
definePageMeta({ layout: 'cms', middleware: 'auth' })
const route = useRoute()
const siteId = String(route.params.siteId)
const siteRole = useSiteRole(siteId)
const fetcher = useRequestFetch()
const { me } = useMe()

const [{ data: site, refresh: refreshSite }, { data: menus }] = await Promise.all([
    useAsyncData(`site-${siteId}`, () => fetcher(`/api/sites/${siteId}`)),
    useAsyncData(`menus-${siteId}`, () => fetcher<{ header: MenuItem[], footer: MenuItem[], legal: MenuItem[] }>(`/api/sites/${siteId}/menus`))
])

const canEdit = computed(() => ROLE_RANK[siteRole.value] >= ROLE_RANK.admin)
const LAYOUT_KEYS = ['headerStyle', 'headerLinks', 'headerColour', 'headerSticky', 'headerGlass', 'headerLine', 'headerSocials', 'headerMode', 'headerOverlayText', 'footerStyle', 'footerColour', 'footerLogo', 'footerDetails', 'footerBadges', 'headerStrip', 'headerStripLeft', 'headerStripRight', 'headerStripDot', 'headerStripDotColour', 'headerCurrent', 'headerButton', 'mobileMenu', 'mobileMenuSize', 'mobileSubmenus', 'footerPhone', 'footerPhoneLogo', 'closing', 'projectHeader', 'projectMore', 'projectAskLabel', 'projectAskUrl'] as const
type LayoutSettings = Pick<Required<SiteTheme>, typeof LAYOUT_KEYS[number]>
const full = computed<Required<SiteTheme>>(() => ({ ...DEFAULT_THEME, ...(site.value?.theme as SiteTheme) }))
const pickLayout = (t: Required<SiteTheme>) => JSON.parse(JSON.stringify(Object.fromEntries(LAYOUT_KEYS.map(k => [k, t[k] ?? (k === 'footerBadges' ? [] : t[k])])))) as LayoutSettings
const saved = ref<LayoutSettings>(pickLayout(full.value))
const layout = ref<LayoutSettings>(pickLayout(full.value))
const theme = computed<Required<SiteTheme>>(() => ({ ...full.value, ...layout.value }))
useHead(() => ({ title: 'Layout · Slate', link: [{ rel: 'stylesheet', href: themeFontsHref(theme.value) }] }))
const dirty = computed(() => JSON.stringify(layout.value) !== JSON.stringify(saved.value))
const status = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')
const hasSocials = computed(() => Object.keys((site.value?.socials as SiteSocials) ?? {}).length > 0)

const headerStyles = [
    { key: 'standard', name: 'Standard', desc: 'Name or logo on the left, links on the right' },
    { key: 'centred', name: 'Centred', desc: 'Logo in the middle with the links underneath' },
    { key: 'mega', name: 'Mega menu', desc: 'Dropdowns open as a wide panel, good for lots of pages' }
] as const
const colourChoices = computed(() => {
    const t = full.value
    return [
        { key: 'page', name: 'Page', colour: t.scheme === 'dark' ? t.dark : t.background },
        { key: 'soft', name: 'Soft', colour: t.soft },
        { key: 'dark', name: 'Dark', colour: t.dark },
        { key: 'primary', name: 'Main', colour: t.primary },
        { key: 'accent', name: 'Accent', colour: t.accent },
        // Extra colours from Theme, as far as there are any
        ...t.tints.map((colour, i) => ({ key: `tint${i + 1}` as ThemeColourChoice, name: `Tint ${i + 1}`, colour }))
    ] as { key: ThemeColourChoice, name: string, colour: string }[]
})
// The Closing section's page, to link to its editor once it exists
const { data: pageList, refresh: refreshPages } = await useAsyncData(`layout-pages-${siteId}`, () => fetcher<PageListItem[]>(`/api/sites/${siteId}/pages`, { query: { projects: '1' } }).catch(() => []))
const closingPage = computed(() => pageList.value?.find(p => p.path === '/_closing'))
const footerStyles = [
    { key: 'simple', name: 'Simple', desc: 'Your links in a single row' },
    { key: 'columns', name: 'Columns', desc: 'Each top-level footer link heads a column of the links nested under it in Menus' },
    { key: 'details', name: 'Find us, links and hours', desc: 'Three columns: your address, your footer links and an opening hours table, from Settings › Business details' },
    { key: 'rows', name: 'Centred rows', desc: 'Badges or logos along the top (like memberships and awards), your links, then the copyright and legal links' }
] as const
// Centred rows: the badges along the top
function addBadge(item: MediaItem) {
    if (layout.value.footerBadges.length >= 8) return
    layout.value.footerBadges.push({ image: item.url, name: item.alt ?? '', url: '' })
}
function moveBadge(i: number, by: number) {
    const list = layout.value.footerBadges
    const j = i + by
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j]!, list[i]!]
}

async function save() {
    status.value = 'saving'
    try {
        const res = await $fetch<SiteTheme>(`/api/sites/${siteId}/theme`, { method: 'PUT', body: layout.value })
        saved.value = pickLayout({ ...DEFAULT_THEME, ...res })
        layout.value = pickLayout({ ...DEFAULT_THEME, ...res })
        status.value = 'saved'
        await Promise.all([refreshSite(), refreshPages()])
    } catch {
        status.value = 'error'
    }
}

// Preview size: Phone shows the header in a phone-sized frame, with a working menu button
const device = ref<'desktop' | 'phone'>('desktop')
// Settings are split by area; On phones holds the phone-only ones and switches the preview to Phone
const tabs = [{ key: 'header', name: 'Header' }, { key: 'footer', name: 'Footer' }, { key: 'pages', name: 'Pages' }, { key: 'phones', name: 'On phones' }] as const
const tab = ref<typeof tabs[number]['key']>('header')
watch(tab, (now, before) => {
    if (now === 'phones') device.value = 'phone'
    else if (before === 'phones') device.value = 'desktop'
})
const sample: Block[] = [{ id: 'l1', type: 'hero', props: { heading: 'Your page content', text: 'The header and footer above and below appear on every page.', buttonLabel: '', buttonUrl: '' } }]
</script>

<template>
    <div class="page">
        <div class="head">
            <h1>Layout</h1>
            <div v-if="canEdit" class="row phone-save" :class="{ dirty }">
                <span v-if="status === 'saved' && !dirty" class="muted" role="status">Saved. Your live site uses it now.</span>
                <span v-if="status === 'error'" class="err" role="alert">Couldn’t save. Check your connection and try again.</span>
                <button class="btn btn-ghost" type="button" :disabled="!dirty" @click="layout = { ...saved }">Discard changes</button>
                <button class="btn btn-dark" type="button" :disabled="!dirty || status === 'saving'" @click="save">{{ status === 'saving' ? 'Saving…' : 'Save layout' }}</button>
            </div>
        </div>
        <p class="lead">How the header and footer look on every page. What’s in them is set in <NuxtLink :to="`/sites/${siteId}/menus`">Menus</NuxtLink>; colours and fonts in <NuxtLink :to="`/sites/${siteId}/theme`">Theme</NuxtLink>.</p>

        <div class="tabs" role="tablist" aria-label="Layout settings">
            <button v-for="tb in tabs" :key="tb.key" type="button" role="tab" class="tab" :class="{ on: tab === tb.key }" :aria-selected="tab === tb.key" @click="tab = tb.key">{{ tb.name }}</button>
        </div>

        <div class="two">
            <div class="controls">
                <template v-if="tab === 'header'">
                <section class="panel box" aria-labelledby="hs-h">
                    <h2 id="hs-h">Header style</h2>
                    <div class="cards" role="radiogroup" aria-labelledby="hs-h">
                        <button v-for="h in headerStyles" :key="h.key" type="button" role="radio" class="card" :class="{ on: layout.headerStyle === h.key }" :aria-checked="layout.headerStyle === h.key" :disabled="!canEdit" @click="layout.headerStyle = h.key">
                            <span class="sketch" :class="h.key" aria-hidden="true"><i class="lg" /><i /><i /><i /></span>
                            <b>{{ h.name }}</b>
                            <span class="muted">{{ h.desc }}</span>
                        </button>
                    </div>
                    <p v-if="layout.headerStyle === 'mega'" class="help">Nest links under a header link in <NuxtLink :to="`/sites/${siteId}/menus`">Menus</NuxtLink> to fill its panel. Pick that header link there to add a feature: a picture and a highlighted link on the right of the panel.</p>
                </section>

                <section class="panel box" aria-labelledby="hc-h">
                    <h2 id="hc-h">Header</h2>
                    <fieldset class="field modes">
                        <legend class="lb">Where it sits</legend>
                        <label class="check"><input v-model="layout.headerMode" type="radio" value="normal" :disabled="!canEdit"> Above the page</label>
                        <label class="check"><input v-model="layout.headerMode" type="radio" value="overlay" :disabled="!canEdit"> See-through, on top of the first section</label>
                        <label class="check"><input v-model="layout.headerMode" type="radio" value="hidden" :disabled="!canEdit"> Hidden: no header on any page</label>
                    </fieldset>
                    <p v-if="layout.headerMode === 'overlay'" class="help">Looks best when each page starts with a hero, a showcase hero or a picture. With “Keep the header at the top” on, it turns solid once visitors scroll.</p>
                    <p v-if="layout.headerMode === 'hidden'" class="help">Visitors can only get around with links on your pages and in the footer.</p>
                    <div v-if="layout.headerMode === 'overlay'" class="field">
                        <span class="lb">Text over the first section</span>
                        <div class="swatches" role="radiogroup" aria-label="Header text over the first section">
                            <button type="button" role="radio" class="sw" :class="{ on: layout.headerOverlayText === 'light' }" :aria-checked="layout.headerOverlayText === 'light'" :disabled="!canEdit" @click="layout.headerOverlayText = 'light'"><i style="background: #fff; box-shadow: inset 0 0 0 1px #c9ccd3" />Light, for dark or coloured sections</button>
                            <button type="button" role="radio" class="sw" :class="{ on: layout.headerOverlayText === 'dark' }" :aria-checked="layout.headerOverlayText === 'dark'" :disabled="!canEdit" @click="layout.headerOverlayText = 'dark'"><i style="background: #1a1d24" />Dark, for light sections</button>
                        </div>
                    </div>
                    <div class="field">
                        <span class="lb">Background</span>
                        <div class="swatches" role="radiogroup" aria-label="Header background">
                            <button v-for="c in colourChoices" :key="c.key" type="button" role="radio" class="sw" :class="{ on: layout.headerColour === c.key }" :aria-checked="layout.headerColour === c.key" :disabled="!canEdit" @click="layout.headerColour = c.key">
                                <i :style="{ background: c.colour }" />{{ c.name }}
                            </button>
                        </div>
                    </div>
                    <label class="check"><input v-model="layout.headerSticky" type="checkbox" :disabled="!canEdit"> Keep the header at the top while scrolling</label>
                    <label class="check"><input v-model="layout.headerLinks" type="checkbox" true-value="pill" false-value="plain" :disabled="!canEdit"> Gather the menu links in a light, rounded pill</label>
                    <label class="check"><input v-model="layout.headerLine" type="checkbox" :disabled="!canEdit"> A thin line along the bottom of the header</label>
                    <label class="check"><input v-model="layout.headerGlass" type="checkbox" :disabled="!canEdit"> Frosted glass: see the page blurred through the header as it scrolls underneath</label>
                    <p v-if="layout.headerGlass && !layout.headerSticky" class="help">Glass shows best with the header kept at the top while scrolling.</p>
                    <label class="check"><input v-model="layout.headerSocials" type="checkbox" :disabled="!canEdit"> Show social media icons in the header</label>
                    <p v-if="layout.headerSocials && !hasSocials" class="help">Add your social links in <NuxtLink :to="`/sites/${siteId}/settings`">Settings</NuxtLink> first.</p>
                    <label class="check"><input v-model="layout.headerCurrent" type="checkbox" true-value="marker" false-value="none" :disabled="!canEdit"> Mark the page you’re on with a highlighter swipe</label>
                    <div class="field">
                        <span class="lb">Header button colour</span>
                        <div class="swatches" role="radiogroup" aria-label="Header button colour">
                            <button type="button" role="radio" class="sw" :class="{ on: layout.headerButton !== 'dark' }" :aria-checked="layout.headerButton !== 'dark'" :disabled="!canEdit" @click="layout.headerButton = 'main'"><i :style="{ background: full.primary }" />Main colour</button>
                            <button type="button" role="radio" class="sw" :class="{ on: layout.headerButton === 'dark' }" :aria-checked="layout.headerButton === 'dark'" :disabled="!canEdit" @click="layout.headerButton = 'dark'"><i :style="{ background: full.dark }" />Dark</button>
                        </div>
                        <span class="help">For a button you’ve added to the header in Menus, like “Get in touch”.</span>
                    </div>
                </section>

                <section class="panel box" aria-labelledby="st-h">
                    <h2 id="st-h">Strip above the header</h2>
                    <label class="check"><input v-model="layout.headerStrip" type="checkbox" :disabled="!canEdit"> Show a thin strip of small text above the header</label>
                    <template v-if="layout.headerStrip">
                        <div class="field">
                            <label for="st-l" class="lb">Left-hand words</label>
                            <input id="st-l" v-model="layout.headerStripLeft" class="inp" type="text" maxlength="80" placeholder="Warrington, UK — Independent web developer" :disabled="!canEdit">
                            <span class="help">Left out on phones, where there’s only room for one side.</span>
                        </div>
                        <div class="field">
                            <label for="st-r" class="lb">Right-hand words</label>
                            <input id="st-r" v-model="layout.headerStripRight" class="inp" type="text" maxlength="80" placeholder="Replies usually the same day" :disabled="!canEdit">
                        </div>
                        <label class="check"><input v-model="layout.headerStripDot" type="checkbox" :disabled="!canEdit"> A dot before the right-hand words</label>
                        <div v-if="layout.headerStripDot" class="field" role="radiogroup" aria-label="Dot colour">
                            <span class="lb">Dot colour</span>
                            <label class="check"><input v-model="layout.headerStripDotColour" type="radio" value="auto" :disabled="!canEdit"> Automatic: your main colour, or one that shows on a header in your main colour</label>
                            <label class="check"><input v-model="layout.headerStripDotColour" type="radio" value="primary" :disabled="!canEdit"> Main colour</label>
                            <label class="check"><input v-model="layout.headerStripDotColour" type="radio" value="accent" :disabled="!canEdit"> Accent colour</label>
                            <label class="check"><input v-model="layout.headerStripDotColour" type="radio" value="page" :disabled="!canEdit"> Page colour</label>
                        </div>
                    </template>
                </section>

                </template>

                <template v-if="tab === 'footer'">
                <section class="panel box" aria-labelledby="fs-h">
                    <h2 id="fs-h">Footer</h2>
                    <div class="cards two-up" role="radiogroup" aria-label="Footer style">
                        <button v-for="f in footerStyles" :key="f.key" type="button" role="radio" class="card" :class="{ on: layout.footerStyle === f.key }" :aria-checked="layout.footerStyle === f.key" :disabled="!canEdit" @click="layout.footerStyle = f.key">
                            <b>{{ f.name }}</b>
                            <span class="muted">{{ f.desc }}</span>
                        </button>
                    </div>
                    <div class="field">
                        <span class="lb">Background</span>
                        <div class="swatches" role="radiogroup" aria-label="Footer background">
                            <button v-for="c in colourChoices" :key="c.key" type="button" role="radio" class="sw" :class="{ on: layout.footerColour === c.key }" :aria-checked="layout.footerColour === c.key" :disabled="!canEdit" @click="layout.footerColour = c.key">
                                <i :style="{ background: c.colour }" />{{ c.name }}
                            </button>
                        </div>
                    </div>
                    <div class="field">
                        <span class="lb">Footer logo</span>
                        <div class="img-row">
                            <img v-if="layout.footerLogo" :src="layout.footerLogo" alt="" class="logo-prev" :style="{ background: colourChoices.find(c => c.key === layout.footerColour)?.colour }">
                            <span v-else class="muted">{{ full.logo ? (full.logoOnDark && isDarkChoice(theme, layout.footerColour) ? 'Using your logo for dark backgrounds (from Theme).' : 'Using your main logo (from Theme).') : 'No logo: your site name shows.' }}</span>
                            <MediaPicker v-if="canEdit" :site-id="siteId" @pick="layout.footerLogo = $event.url" />
                            <button v-if="layout.footerLogo && canEdit" class="btn btn-plain btn-sm" type="button" @click="layout.footerLogo = ''">Use the Theme logo</button>
                        </div>
                        <span class="help">Pick a different image if your logo doesn’t show up well on the footer colour, e.g. a white version.</span>
                    </div>
                    <div v-if="layout.footerStyle === 'rows'" class="field">
                        <span class="lb">Badges and logos along the top</span>
                        <span class="help">Up to 8, like memberships, accreditations or awards. Your logo shows instead if there are none.</span>
                        <ul v-if="layout.footerBadges.length" class="badge-list">
                            <li v-for="(b, i) in layout.footerBadges" :key="i">
                                <img :src="b.image" alt="" class="logo-prev" :style="{ background: colourChoices.find(c => c.key === layout.footerColour)?.colour }">
                                <label class="fld-sm"><span>Name</span><input v-model="b.name" class="inp" maxlength="80" :disabled="!canEdit" placeholder="e.g. British Cycling"></label>
                                <label class="fld-sm"><span>Links to (optional)</span><input v-model="b.url" class="inp" maxlength="500" :disabled="!canEdit" placeholder="https://"></label>
                                <span v-if="canEdit" class="badge-acts">
                                    <button class="btn btn-plain btn-sm" type="button" :disabled="i === 0" :aria-label="`Move ${b.name || 'badge'} earlier`" @click="moveBadge(i, -1)">↑</button>
                                    <button class="btn btn-plain btn-sm" type="button" :disabled="i === layout.footerBadges.length - 1" :aria-label="`Move ${b.name || 'badge'} later`" @click="moveBadge(i, 1)">↓</button>
                                    <button class="btn btn-plain btn-sm" type="button" @click="layout.footerBadges.splice(i, 1)">Remove</button>
                                </span>
                            </li>
                        </ul>
                        <MediaPicker v-if="canEdit && layout.footerBadges.length < 8" :site-id="siteId" @pick="addBadge" />
                    </div>
                    <label class="check"><input v-model="layout.footerDetails" type="checkbox" :disabled="!canEdit"> Show your address, phone, email and opening hours</label>
                    <p class="help">They come from <NuxtLink :to="`/sites/${siteId}/settings`">Settings › Business details</NuxtLink>. Social icons show in the footer whenever you’ve added links there too.</p>
                </section>

                </template>

                <template v-if="tab === 'pages'">
                <section class="panel box" aria-labelledby="cl-h">
                    <h2 id="cl-h">Closing section</h2>
                    <label class="check"><input v-model="layout.closing" type="checkbox" :disabled="!canEdit"> Show a closing section above the footer on every page</label>
                    <p class="help">A call to action you write once, shown at the bottom of every page and project. Pages with a form (like Contact) leave it out.</p>
                    <p v-if="layout.closing && closingPage && saved.closing" class="help"><NuxtLink :to="`/sites/${siteId}/pages/${closingPage.id}`">Edit the closing section</NuxtLink></p>
                    <p v-else-if="layout.closing" class="help">Save to create it. It starts with a sample you can change in Pages › Closing section.</p>
                </section>

                <section class="panel box" aria-labelledby="pp-h">
                    <h2 id="pp-h">Project pages</h2>
                    <fieldset class="field">
                        <legend class="lb">Top of each project</legend>
                        <label class="check"><input v-model="layout.projectHeader" type="radio" value="classic" :disabled="!canEdit"> Classic: the cover beside the details and links</label>
                        <label class="check"><input v-model="layout.projectHeader" type="radio" value="strip" :disabled="!canEdit"> Strip: category chip, big title, the details in a strip, buttons, then a wide cover</label>
                    </fieldset>
                    <label class="check"><input v-model="layout.projectMore" type="checkbox" :disabled="!canEdit"> Show “More like this” at the bottom: three other projects, the same category first</label>
                    <div class="field">
                        <label for="pp-l" class="lb">Button on every project (optional)</label>
                        <input id="pp-l" v-model="layout.projectAskLabel" class="inp" type="text" maxlength="60" placeholder="Want one like this?" :disabled="!canEdit">
                        <span class="help">For the strip layout. Leave empty for no button.</span>
                    </div>
                    <div v-if="layout.projectAskLabel" class="field">
                        <label for="pp-u" class="lb">The button goes to</label>
                        <input id="pp-u" v-model="layout.projectAskUrl" class="inp" type="text" maxlength="500" placeholder="/contact" :disabled="!canEdit">
                    </div>
                </section>
                </template>

                <template v-if="tab === 'phones'">
                <section class="panel box" aria-labelledby="pm-h">
                    <h2 id="pm-h">Phone menu</h2>
                    <fieldset class="field modes">
                        <legend class="lb">Menu on phones</legend>
                        <label class="check"><input v-model="layout.mobileMenu" type="radio" value="plain" :disabled="!canEdit"> Plain: links on the header colour</label>
                        <label class="check"><input v-model="layout.mobileMenu" type="radio" value="tinted" :disabled="!canEdit"> Coloured blocks: each link a block in one of your tints, on a dark panel</label>
                    </fieldset>
                    <p v-if="layout.mobileMenu === 'tinted' && !full.tints.length" class="help">Add tints in <NuxtLink :to="`/sites/${siteId}/theme`">Theme › Colours</NuxtLink>. Until then the blocks use your Soft colour.</p>
                    <fieldset class="field modes">
                        <legend class="lb">Phone menu text size</legend>
                        <label class="check"><input v-model="layout.mobileMenuSize" type="radio" value="small" :disabled="!canEdit"> Small</label>
                        <label class="check"><input v-model="layout.mobileMenuSize" type="radio" value="medium" :disabled="!canEdit"> Medium</label>
                        <label class="check"><input v-model="layout.mobileMenuSize" type="radio" value="large" :disabled="!canEdit"> Large</label>
                    </fieldset>
                    <fieldset class="field modes">
                        <legend class="lb">Sub-pages in the phone menu</legend>
                        <label class="check"><input v-model="layout.mobileSubmenus" type="radio" value="next" :disabled="!canEdit"> Next level: an arrow beside the parent opens its sub-pages, with a Back button</label>
                        <label class="check"><input v-model="layout.mobileSubmenus" type="radio" value="open" :disabled="!canEdit"> Listed: sub-pages shown under their parent</label>
                    </fieldset>
                </section>
                <section class="panel box" aria-labelledby="pf-h">
                    <h2 id="pf-h">Footer</h2>
                    <fieldset class="field modes">
                        <legend class="lb">Footer on phones</legend>
                        <label class="check"><input v-model="layout.footerPhone" type="radio" value="open" :disabled="!canEdit"> Everything showing</label>
                        <label class="check"><input v-model="layout.footerPhone" type="radio" value="collapsed" :disabled="!canEdit"> Collapsed: each heading opens its section, so a long footer stays short</label>
                    </fieldset>
                    <p v-if="layout.footerPhone === 'collapsed' && layout.footerStyle === 'simple' && !layout.footerDetails" class="help">The simple footer has no headings to collapse. Choose another footer style, or show your business details.</p>
                    <fieldset class="field modes">
                        <legend class="lb">Logo on phones</legend>
                        <label class="check"><input v-model="layout.footerPhoneLogo" type="radio" value="top" :disabled="!canEdit"> Centred at the top of the footer</label>
                        <label class="check"><input v-model="layout.footerPhoneLogo" type="radio" value="same" :disabled="!canEdit"> As on computers<template v-if="layout.footerStyle === 'details'"> (the “Find us, links and hours” footer has no logo)</template></label>
                    </fieldset>
                </section>
                </template>
            </div>

            <section aria-label="Layout preview" class="preview-col">
                <div class="prev-top">
                    <span class="muted">{{ device === 'phone' ? 'Preview. Tap the menu button to try the phone menu.' : 'Preview. Hover a header link with links under it to see its dropdown.' }}</span>
                    <div class="seg" role="group" aria-label="Preview size">
                        <button type="button" :class="{ on: device === 'desktop' }" :aria-pressed="device === 'desktop'" @click="device = 'desktop'">Computer</button>
                        <button type="button" :class="{ on: device === 'phone' }" :aria-pressed="device === 'phone'" @click="device = 'phone'">Phone</button>
                    </div>
                </div>
                <div class="preview page-area" :class="device" :style="siteThemeVars(theme)">
                    <div class="preview-scroll">
                    <SiteHeader :name="site?.name ?? ''" :items="menus?.header ?? []" :theme="theme" :socials="(site?.socials as SiteSocials)" preview />
                    <BlockRenderer :blocks="sample" />
                    <SiteFooter :name="site?.name ?? ''" :items="menus?.footer ?? []" :legal="menus?.legal ?? []" :theme="theme" :socials="(site?.socials as SiteSocials)" :business="((site as { business?: BusinessDetails } | null)?.business)" preview />
                    </div>
                </div>
            </section>
        </div>
    </div>
</template>

<style scoped>
.page { display: flex; flex-direction: column; gap: 24px; }
.head { align-items: center; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
h2 { font-size: 17px; margin: 0; }
.row { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; }
.err { color: var(--danger); font-size: 14px; }
.lead { color: var(--text-body); font-size: 15px; line-height: 1.6; margin: -12px 0 0; }
.two { align-items: start; display: grid; gap: 24px; grid-template-columns: minmax(0, 400px) minmax(0, 1fr); }
.controls { display: flex; flex-direction: column; gap: 20px; }
.box { display: flex; flex-direction: column; gap: 14px; padding: 20px; }
.lb { display: block; font-size: 14px; font-weight: 600; margin-bottom: 8px; }
.cards { display: grid; gap: 10px; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.cards.two-up { grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); }
.card { background: var(--white); border: 1.5px solid var(--line); border-radius: var(--radius-lg); color: var(--quarry); cursor: pointer; display: flex; flex-direction: column; font: inherit; gap: 4px; padding: 10px; text-align: left; }
.card .muted { font-size: 12px; line-height: 1.35; }
.card.on { border-color: var(--quarry); box-shadow: 0 0 0 1px var(--quarry); }
.card:disabled { cursor: default; }
.sketch { align-items: center; background: var(--paper); border-radius: 4px; display: flex; gap: 4px; height: 34px; margin-bottom: 4px; padding: 0 8px; }
.sketch i { background: #c3c8d1; border-radius: 2px; height: 4px; width: 12px; }
.sketch .lg { background: var(--quarry); height: 8px; margin-right: auto; width: 22px; }
.sketch.centred { flex-wrap: wrap; justify-content: center; padding: 4px 8px; }
.sketch.centred .lg { flex-basis: 100%; margin: 0 auto; max-width: 22px; }
.sketch.mega { position: relative; }
.sketch.mega::after { background: #dde1e7; border-radius: 2px; bottom: -6px; content: ''; height: 10px; left: 30%; position: absolute; right: 6px; }
.swatches { display: flex; flex-wrap: wrap; gap: 8px; }
.sw { align-items: center; background: var(--white); border: 1.5px solid var(--line); border-radius: 999px; cursor: pointer; display: inline-flex; font: inherit; font-size: 13px; font-weight: 600; gap: 6px; padding: 4px 10px 4px 4px; }
.sw i { border: 1px solid rgb(0 0 0 / 15%); border-radius: 50%; display: block; height: 22px; width: 22px; }
.sw.on { border-color: var(--quarry); box-shadow: 0 0 0 1px var(--quarry); }
.check { align-items: center; display: flex; font-size: 14px; gap: 8px; }
.preview-col { display: flex; flex-direction: column; gap: 8px; position: sticky; top: 16px; }
.preview { border-radius: var(--radius-lg); box-shadow: 0 0 0 1px var(--line), 0 8px 24px rgb(46 52 69 / 8%); overflow: hidden; }
/* The blocks lay out by the preview's width. On Phone the header and footer do too (page); on Computer they keep
   their computer layout, since this column is narrower than a real computer screen */
.preview-scroll { container-name: site; container-type: inline-size; }
.preview.phone .preview-scroll { container-name: site page; }
/* Phone: a phone-sized frame. The transform makes the phone menu (fixed to the screen on a real phone) fill this frame */
.preview.phone { align-self: center; border-radius: 28px; height: min(720px, 80vh); transform: translateZ(0); width: 390px; }
.preview.phone .preview-scroll { height: 100%; overflow-y: auto; }
.preview.phone :deep(.sh-nav) { height: auto; }
.tabs { border-bottom: 1px solid var(--line); display: flex; gap: 4px; margin-bottom: 20px; overflow-x: auto; scrollbar-width: none; }
.tabs::-webkit-scrollbar { display: none; }
.tab { background: none; border: 0; border-bottom: 2.5px solid transparent; color: var(--text-muted); cursor: pointer; flex: none; font: inherit; font-size: 15px; font-weight: 600; margin-bottom: -1px; padding: 10px 12px 12px; }
.tab:hover { color: var(--text); }
.tab.on { border-bottom-color: var(--quarry); color: var(--text); }
.tab:focus-visible { border-radius: 6px; outline: 3px solid var(--lichen-focus); }
.prev-top { align-items: center; display: flex; flex-wrap: wrap; gap: 8px 12px; justify-content: space-between; }
.seg { background: var(--mist); border-radius: var(--radius-lg); display: inline-flex; gap: 2px; padding: 3px; }
.seg button { background: transparent; border: 0; border-radius: var(--radius); color: var(--text-body); cursor: pointer; font: inherit; font-size: 13px; font-weight: 600; height: 30px; padding: 0 10px; }
.seg button.on { background: var(--white); box-shadow: 0 1px 2px rgb(46 52 69 / 15%); color: var(--quarry); }
@media (max-width: 1100px) { .two { grid-template-columns: minmax(0, 1fr); } .preview-col { position: static; } .cards { grid-template-columns: minmax(0, 1fr); } }
.img-row { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
.logo-prev { border-radius: 4px; height: 40px; max-width: 200px; object-fit: contain; padding: 6px; }
.modes { border: 0; display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; }
.modes legend { margin-bottom: 6px; padding: 0; }
.inp { font-size: 15px; height: 42px; }
.badge-list { display: flex; flex-direction: column; gap: 12px; list-style: none; margin: 4px 0 8px; padding: 0; }
.badge-list li { align-items: end; display: flex; flex-wrap: wrap; gap: 12px; }
.badge-list .logo-prev { align-self: center; }
.fld-sm { display: flex; flex: 1 1 180px; flex-direction: column; font-size: 13px; gap: 4px; }
.badge-acts { display: flex; gap: 4px; }
</style>
