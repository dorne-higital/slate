<script setup lang="ts">
// A client site's header. `preview` turns links inert (used inside the editor, theme and layout previews).
// Style comes from the theme: standard (name left, links right), centred, or mega (wide dropdown panels).
// Resolved here, not in the template: there it renders a dead <nuxtlink> tag
const nuxtLink = resolveComponent('NuxtLink')
const props = defineProps<{ name: string, items: MenuItem[], preview?: boolean, compact?: boolean, theme?: SiteTheme | null, socials?: SiteSocials | null, account?: { signIn: 'link' | 'button' | 'none' } | null }>()
// Customer accounts: Sign in, or the signed-in customer's initials. Read in the browser only, since pages are cached for everyone
const account = computed(() => props.account && props.account.signIn !== 'none' ? props.account : null)
const initials = ref('')
onMounted(() => {
    const m = /(?:^|;\s*)slate_customer_hi=([^;]+)/.exec(document.cookie)
    initials.value = m ? decodeURIComponent(m[1]!).slice(0, 2) : ''
})
const tree = computed(() => menuTree(props.items))
// Buttons (like "Say hello") come after the links: at the end of the row on a computer, at the bottom of the phone menu
const links = computed(() => tree.value.filter(i => !i.button))
const buttons = computed(() => tree.value.filter(i => i.button))
// No links, buttons or social icons: just the logo, with no empty menu (or menu button) beside it
const hasMenu = computed(() => tree.value.length > 0 || !!t.value.headerSocials)
const open = ref(false)
// Previews (editor, Theme, Layout, Menus) aren't inside the live site's page box, so the header's own
// width rules can't see how wide it is. Measure it instead: narrow previews show the phone menu button
const root = ref<HTMLElement | null>(null)
const narrow = ref(false)
let sizeWatch: ResizeObserver | null = null
onMounted(() => {
    if (!props.preview || !root.value) return
    sizeWatch = new ResizeObserver(([e]) => { narrow.value = (e?.contentRect.width ?? 1000) <= 720 })
    sizeWatch.observe(root.value)
})
const isCompact = computed(() => props.compact || (props.preview && narrow.value))
// Phone menu › Next level: the parent whose sub-pages are showing (null: the main list)
const sub = ref<string | null>(null)
const subItem = computed(() => links.value.find(i => i.id === sub.value) ?? null)
const nextLevel = computed(() => t.value.mobileSubmenus !== 'open')
// A parent that's a real page or section (not just "#") gets a "View all" link at the top of its next level
const hasPage = (url: string) => !!url && url !== '#'
watch(open, (v) => {
    if (!v) sub.value = null
})
const toggle = ref<HTMLButtonElement | null>(null)
const isInternal = (url: string) => url.startsWith('/')
// Menus › Feature in the dropdown: a card beside the links, for the Mega header style only
const featureOf = (item: MenuItem) => t.value.headerStyle === 'mega' && item.feature && (item.feature.title || item.feature.image) ? item.feature : null
const t = computed(() => ({ ...DEFAULT_THEME, ...props.theme }))
// See-through over the first section until you scroll (then the normal header colour, if it stays at the top)
const overlay = computed(() => t.value.headerMode === 'overlay')
const scrolled = ref(false)
function onScroll() {
    scrolled.value = window.scrollY > 24
}
onMounted(() => {
    if (!overlay.value || props.preview) return
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
// Previews (editor, Layout) show the solid header: there's no real first section behind it there
const clear = computed(() => overlay.value && !props.preview && !scrolled.value && !open.value)
// On a dark or coloured header (or light text over the first section), use the light version of the logo if there is one
const onDark = computed(() => clear.value ? t.value.headerOverlayText === 'light' : isDarkChoice(t.value, t.value.headerColour))
const logo = computed(() => (onDark.value && t.value.logoOnDark) || t.value.logo)
// Layout › Header strip: small words above the header (the left ones are left out on phones)
const strip = computed(() => t.value.headerStrip && !!(t.value.headerStripLeft || t.value.headerStripRight))
const dot = computed(() => stripDotColour(t.value))
// Layout › Mark the current page: a project page (/work/x) marks Work too
const route = useRoute()
function isCurrent(url: string) {
    if (t.value.headerCurrent !== 'marker' || props.preview || !isInternal(url) || url === '/' || url.includes('#')) return false
    const base = url.replace(/\/$/, '')
    return route.path === base || route.path.startsWith(`${base}/`)
}

// The phone menu covers the screen: stop the page scrolling behind it, close on Esc or when the window gets wide
function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape' && open.value) {
        open.value = false
        toggle.value?.focus()
    }
}
function onResize() {
    if (window.innerWidth > 720) open.value = false
}
watch(open, (v) => {
    if (props.preview) return
    document.documentElement.style.overflow = v ? 'hidden' : ''
    if (v) {
        window.addEventListener('keydown', onKey)
        window.addEventListener('resize', onResize)
    } else {
        window.removeEventListener('keydown', onKey)
        window.removeEventListener('resize', onResize)
    }
})
onBeforeUnmount(() => {
    sizeWatch?.disconnect()
    if (open.value) document.documentElement.style.overflow = ''
    window.removeEventListener('keydown', onKey)
    window.removeEventListener('resize', onResize)
})
</script>

<template>
    <header ref="root" class="sh" :class="[`style-${t.headerStyle}`, {
        'cur-marker': t.headerCurrent === 'marker', 'hb-dark': t.headerButton === 'dark', 'mm-tinted': t.mobileMenu === 'tinted', [`mm-${t.mobileMenuSize}`]: true, 'mm-next': nextLevel, 'in-sub': !!subItem, 'has-strip': strip, 'ink-line': t.cardStyle === 'outlined', pill: t.headerLinks === 'pill', sticky: t.headerSticky && !preview, glass: t.headerGlass, 'no-line': t.headerLine === false, overlay: overlay && !preview, clear, 'clear-light': clear && t.headerOverlayText === 'light', 'is-hidden': preview && t.headerMode === 'hidden', 'menu-open': open }]">
        <div v-if="strip" class="sh-strip">
            <div class="sh-strip-in">
                <span v-if="t.headerStripLeft" class="sh-strip-l">{{ t.headerStripLeft }}</span>
                <span v-if="t.headerStripRight" class="sh-strip-r"><i v-if="t.headerStripDot" class="sh-dot" :class="`dot-${dot}`" aria-hidden="true" />{{ t.headerStripRight }}</span>
            </div>
        </div>
        <div class="sh-bar">
            <component :is="preview ? 'span' : nuxtLink" to="/" class="sh-name" :aria-label="logo ? name : undefined">
                <img v-if="logo" :src="logo" :alt="name" class="sh-logo">
                <template v-else>{{ name }}</template>
            </component>
            <span v-if="preview && isCompact && hasMenu" class="sh-toggle shown" aria-hidden="true"><span class="bars"><i /><i /><i /></span></span>
            <button v-if="!isCompact && hasMenu" ref="toggle" class="sh-toggle" type="button" :aria-expanded="open" aria-controls="site-menu" :aria-label="open ? 'Close menu' : 'Open menu'" @click="open = !open">
                <span class="bars" aria-hidden="true"><i /><i /><i /></span>
            </button>
            <nav v-if="!isCompact && hasMenu" id="site-menu" aria-label="Main" class="sh-nav" :class="{ open }">
                <div v-for="item in links" :key="item.id" class="sh-item" :class="{ drop: item.children.length }">
                    <span v-if="preview" class="sh-link" :class="{ btn: item.button }">{{ item.label }}</span>
                    <NuxtLink v-else-if="isInternal(item.url)" :to="item.url" class="sh-link" :class="{ btn: item.button, 'is-current': isCurrent(item.url) }" :aria-current="isCurrent(item.url) ? 'page' : undefined" :exact-active-class="item.url.includes('#') ? 'sh-section' : undefined" @click="open = false">{{ item.label }}</NuxtLink>
                    <a v-else :href="item.url" class="sh-link" :class="{ btn: item.button }" :target="item.newTab ? '_blank' : undefined" :rel="item.newTab ? 'noopener' : undefined" @click="open = false">{{ item.label }}</a>
                    <button v-if="item.children.length && nextLevel" type="button" class="sh-more" :aria-label="`${item.label}: show its pages`" @click="sub = item.id">
                        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
                    </button>
                    <div v-if="item.children.length" class="sh-sub" :class="{ 'has-feature': !!featureOf(item) }">
                        <div class="sh-mega-main">
                            <span v-if="t.headerStyle === 'mega'" class="sh-mega-title">{{ item.label }}</span>
                            <div class="sh-sub-links">
                                <template v-for="child in item.children" :key="child.id">
                                    <span v-if="preview" class="sh-sublink">{{ child.label }}</span>
                                    <NuxtLink v-else-if="isInternal(child.url)" :to="child.url" class="sh-sublink" @click="open = false">{{ child.label }}</NuxtLink>
                                    <a v-else :href="child.url" class="sh-sublink" :target="child.newTab ? '_blank' : undefined" @click="open = false">{{ child.label }}</a>
                                </template>
                            </div>
                            <template v-if="featureOf(item) && hasPage(item.url)">
                                <span v-if="preview" class="sh-mega-all">View all {{ item.label.toLowerCase() }} →</span>
                                <NuxtLink v-else-if="isInternal(item.url)" :to="item.url" class="sh-mega-all" @click="open = false">View all {{ item.label.toLowerCase() }} <span aria-hidden="true">→</span></NuxtLink>
                                <a v-else :href="item.url" class="sh-mega-all">View all {{ item.label.toLowerCase() }} <span aria-hidden="true">→</span></a>
                            </template>
                        </div>
                        <MegaFeature v-if="featureOf(item)" :feature="featureOf(item)!" :preview="preview" @go="open = false" />
                    </div>
                </div>
                <!-- Phone menu › Next level: one parent's sub-pages, with Back and (if the parent is a page) View all -->
                <div v-if="subItem" class="sh-level2">
                    <button type="button" class="sh-back" @click="sub = null">
                        <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
                        Back
                    </button>
                    <span class="sh-level2-title">{{ subItem.label }}</span>
                    <template v-if="hasPage(subItem.url)">
                        <span v-if="preview" class="sh-sublink sh-all">View all</span>
                        <NuxtLink v-else-if="isInternal(subItem.url)" :to="subItem.url" class="sh-sublink sh-all" @click="open = false">View all</NuxtLink>
                        <a v-else :href="subItem.url" class="sh-sublink sh-all" :target="subItem.newTab ? '_blank' : undefined" @click="open = false">View all</a>
                    </template>
                    <template v-for="child in subItem.children" :key="child.id">
                        <span v-if="preview" class="sh-sublink">{{ child.label }}</span>
                        <NuxtLink v-else-if="isInternal(child.url)" :to="child.url" class="sh-sublink" @click="open = false">{{ child.label }}</NuxtLink>
                        <a v-else :href="child.url" class="sh-sublink" :target="child.newTab ? '_blank' : undefined" @click="open = false">{{ child.label }}</a>
                    </template>
                    <MegaFeature v-if="featureOf(subItem)" :feature="featureOf(subItem)!" :preview="preview" class="sh-level2-feature" @go="open = false" />
                </div>
                <div v-if="buttons.length || t.headerSocials || account" class="sh-end">
                    <div v-for="item in buttons" :key="item.id" class="sh-item">
                        <span v-if="preview" class="sh-link btn">{{ item.label }}</span>
                        <NuxtLink v-else-if="isInternal(item.url)" :to="item.url" class="sh-link btn" @click="open = false">{{ item.label }}</NuxtLink>
                        <a v-else :href="item.url" class="sh-link btn" :target="item.newTab ? '_blank' : undefined" :rel="item.newTab ? 'noopener' : undefined" @click="open = false">{{ item.label }}</a>
                    </div>
                    <SocialIcons v-if="t.headerSocials" :socials="socials" :preview="preview" :size="18" class="sh-soc" />
                    <!-- Sign in (or their initials) goes last, at the far right -->
                    <div v-if="account" class="sh-item">
                        <span v-if="preview" class="sh-link" :class="{ btn: account.signIn === 'button' }">Sign in</span>
                        <NuxtLink v-else-if="initials" to="/account" class="sh-me" aria-label="Your account" @click="open = false">{{ initials }}</NuxtLink>
                        <NuxtLink v-else to="/account" class="sh-link" :class="{ btn: account.signIn === 'button' }" @click="open = false">Sign in</NuxtLink>
                    </div>
                </div>
            </nav>
        </div>
    </header>
</template>

<style scoped>
.sh { background: var(--site-header-bg, var(--site-bg)); border-bottom: 1px solid rgb(0 0 0 / 8%); color: var(--site-header-text, var(--site-heading)); font-family: var(--site-body-font); position: relative; z-index: 20; }
.sh.sticky { position: sticky; top: 0; }
/* Frosted glass: the header colour at 70%, blurring what scrolls underneath. Solid where blur isn't supported. */
@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    .sh.glass { -webkit-backdrop-filter: saturate(170%) blur(16px); backdrop-filter: saturate(170%) blur(16px); background: color-mix(in srgb, var(--site-header-bg, var(--site-bg)) 70%, transparent); border-bottom-color: rgb(255 255 255 / 18%); box-shadow: 0 1px 0 rgb(0 0 0 / 6%); }
}
@media (prefers-reduced-transparency: reduce) { .sh.glass { background: var(--site-header-bg, var(--site-bg)); } }
/* Over the first section: no background until scrolled. Not sticky: it scrolls away with the page. */
.sh.no-line { border-bottom-color: transparent; box-shadow: none; }
.sh.overlay { left: 0; position: absolute; right: 0; top: 0; transition: background-color .2s, box-shadow .2s; }
.sh.overlay.sticky { position: fixed; }
.sh.clear { -webkit-backdrop-filter: none; backdrop-filter: none; background: transparent; border-bottom-color: transparent; box-shadow: none; color: var(--site-heading); }
/* border-box: otherwise the fade repeats into the see-through bottom border as a thin dark line */
.sh.clear-light { background: linear-gradient(rgb(0 0 0 / 42%), rgb(0 0 0 / 0%)) border-box; color: #fff; }
.sh.clear-light .sh-link:not(.btn) { text-shadow: 0 1px 12px rgb(0 0 0 / 25%); }
.sh.clear .sh-sub .sh-sublink { color: var(--site-heading); }
.sh.is-hidden { opacity: .45; }
@media (prefers-reduced-motion: reduce) { .sh.overlay { transition: none; } }
.sh-bar { align-items: center; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; margin: 0 auto; max-width: var(--site-width, 1120px); min-height: 72px; padding: 0 var(--site-gutter, 24px); }
.sh-name { align-items: center; color: inherit; display: inline-flex; font-family: var(--site-heading-font); font-size: 20px; font-weight: var(--site-heading-weight, 800); text-decoration: none; }
.sh-logo { display: block; height: var(--site-logo-height, 36px); max-width: 240px; object-fit: contain; width: auto; }
.sh-nav { align-items: center; display: flex; flex-wrap: wrap; gap: 8px 24px; }
.sh-item { position: relative; }
.sh-link { color: inherit; cursor: pointer; display: inline-block; font-size: var(--site-nav-size, 15px); font-weight: 500; padding: 8px 0; text-decoration: none; text-transform: var(--site-nav-case, none); }
.sh-link:hover, .sh-link.router-link-exact-active { text-decoration: underline; text-decoration-color: var(--site-accent, currentcolor); text-decoration-thickness: 2px; text-underline-offset: 6px; }
.sh-link.btn { background: var(--btn-bg, var(--site-primary)); border-radius: var(--site-radius); color: var(--btn-text, var(--site-primary-text)); font-weight: 700; padding: 9px 16px; text-decoration: none; text-transform: var(--site-button-case, none); }
/* The header button follows Theme › Buttons › Main */
.sh-link.btn { transition: background-color .18s ease, color .18s ease, box-shadow .18s ease, transform .18s ease; }
.sh-link.btn:hover { background: var(--btn-hover-bg, var(--site-primary)); box-shadow: var(--btn-hover-shadow, 0 0 #0000); color: var(--btn-hover-text, var(--site-primary-text)); transform: var(--btn-hover-move, none); }
.sh-link:focus-visible { outline: 2px solid currentcolor; outline-offset: 3px; }
.sh-me { align-items: center; background: var(--site-primary); border-radius: 50%; color: var(--site-primary-text); display: inline-flex; font-size: 13px; font-weight: 700; height: 36px; justify-content: center; letter-spacing: .02em; text-decoration: none; width: 36px; }
.sh-me:focus-visible { outline: 2px solid currentcolor; outline-offset: 3px; }
/* Layout › Button outline (Theme) reaches the header button too; nothing shows without it */
.sh-link.btn { box-shadow: var(--btn-ring, 0 0 #0000); }
.sh-link.btn:hover { box-shadow: var(--btn-ring, 0 0 #0000), var(--btn-hover-shadow, 0 0 #0000); }
/* Layout › Header button: the dark colour, turning to the main colour when pointed at */
.hb-dark { --btn-bg: var(--site-dark); --btn-text: var(--site-on-dark); --btn-hover-bg: var(--site-primary); --btn-hover-text: var(--site-primary-text); }
/* Layout › Mark the current page: the highlighter swipe behind the link (the theme's marker, else the first tint, else the accent) */
.cur-marker .sh-link.is-current:not(.btn), .cur-marker .sh-link.router-link-exact-active:not(.btn) { background: linear-gradient(100deg, transparent 0 3%, var(--site-mark, var(--site-tint-1, var(--site-accent))) 3% 97%, transparent 97%) 0 70% / 100% 60% no-repeat; color: inherit; text-decoration: none; }
/* Outlined cards (Theme): the header's bottom line is a firm dark one, if it has one */
.sh.ink-line:not(.no-line):not(.clear) { border-bottom: 2px solid var(--site-heading); }
/* Header strip: small capitals in the labels font, a line underneath */
.sh-strip { border-bottom: 1px solid color-mix(in srgb, currentcolor 18%, transparent); font-family: var(--site-eyebrow-font, var(--site-body-font)); font-size: 12px; letter-spacing: .06em; text-transform: uppercase; }
.sh-strip-in { display: flex; gap: 16px; justify-content: space-between; margin: 0 auto; max-width: var(--site-width, 1120px); opacity: .8; padding: 10px var(--site-gutter, 24px); }
.sh-strip-r { margin-left: auto; }
.sh-dot { background: var(--site-primary); border-radius: 50%; display: inline-block; height: 8px; margin-right: 8px; vertical-align: 1px; width: 8px; }
/* On a header in (or close to) the main colour, the dot switches so it still shows */
.sh-dot.dot-accent { background: var(--site-accent); }
.sh-dot.dot-page { background: var(--site-bg); }
@media (prefers-reduced-motion: reduce) { .sh-link.btn { transition: none; } .sh-link.btn:hover { transform: none; } }
.drop > .sh-link::after { content: ' ▾'; font-size: 11px; }
.sh-sub { background: var(--site-bg); border-radius: 8px; box-shadow: var(--site-card-ring, 0 8px 24px rgb(0 0 0 / 12%)); color: var(--site-heading); display: none; flex-direction: column; left: -12px; min-width: 200px; padding: 8px; position: absolute; top: 100%; z-index: 10; }
.sh-sub-links { display: flex; flex-direction: column; }
.sh-item:hover .sh-sub, .sh-item:focus-within .sh-sub { display: flex; }
.sh-sublink { border-radius: 6px; color: var(--site-heading); font-size: 15px; padding: 8px 12px; text-decoration: none; }
.sh-sublink:hover { background: var(--site-surface); }
.sh-end { display: contents; }
.sh-soc { margin-left: 4px; }

/* Menu button for phones: three lines in a soft round button, turning into a cross when the menu is open */
.sh-toggle { align-items: center; background: color-mix(in srgb, currentcolor 8%, transparent); border: 0; border-radius: 50%; color: inherit; cursor: pointer; display: none; height: 44px; justify-content: center; padding: 0; width: 44px; }
.sh-toggle.shown { display: inline-flex; }
.sh-more, .sh-level2 { display: none; }
.sh-toggle:focus-visible { outline: 2px solid currentcolor; outline-offset: 2px; }
.bars { display: block; height: 14px; position: relative; width: 20px; }
.bars i { background: currentcolor; border-radius: 2px; height: 2px; left: 0; position: absolute; transition: transform .22s ease, opacity .15s ease, top .22s ease; width: 100%; }
.bars i:nth-child(1) { top: 0; }
.bars i:nth-child(2) { top: 6px; }
.bars i:nth-child(3) { top: 12px; }
.sh-toggle[aria-expanded='true'] .bars i:nth-child(1) { top: 6px; transform: rotate(45deg); }
.sh-toggle[aria-expanded='true'] .bars i:nth-child(2) { opacity: 0; }
.sh-toggle[aria-expanded='true'] .bars i:nth-child(3) { top: 6px; transform: rotate(-45deg); }
.sh.clear-light .sh-toggle { background: rgb(255 255 255 / 16%); }
@media (prefers-reduced-motion: reduce) { .bars i { transition: none; } }

/* Links in a pill: a light rounded panel holding the links, with any button at its end */
.pill .sh-nav { background: color-mix(in srgb, currentcolor 4%, var(--site-header-bg, var(--site-bg))); border-radius: 999px; gap: 4px; padding: 5px 5px 5px 8px; }
.pill .sh-link { border-radius: 999px; padding: 8px 14px; }
.pill .sh-link:not(.btn):hover, .pill .sh-link.router-link-exact-active:not(.btn) { background: var(--site-header-bg, var(--site-bg)); text-decoration: none; }
.pill .sh-link.btn { border-radius: 999px; margin-left: 4px; padding: 9px 18px; }
.pill.clear .sh-nav { background: rgb(255 255 255 / 14%); }
/* Light words over the first section: a hovered or current link becomes a white pill with dark words, never white on white */
.pill.clear-light .sh-link:not(.btn):hover, .pill.clear-light .sh-link.router-link-exact-active:not(.btn) { background: #fff; color: var(--site-dark, #1D2230); text-shadow: none; }

/* Centred: name on its own line, links centred underneath */
.style-centred .sh-bar { flex-direction: column; gap: 6px; justify-content: center; padding-bottom: 10px; padding-top: 16px; }
.style-centred .sh-nav { justify-content: center; }

/* Mega: dropdowns become a wide panel with the links in columns */
.style-mega .sh-bar { position: relative; }
.style-mega .sh-item { position: static; }
.style-mega .sh-sub { border-radius: 0 0 10px 10px; gap: 12px; left: 24px; padding: 24px 28px; right: 24px; }
/* The mega panel hangs from the bottom of the whole bar, below the link: an invisible strip under the link keeps it open
   while the pointer crosses that gap (computers only; on phones the panel sits inline) */
@container page (min-width: 721px) {
    .style-mega .sh-item.drop > .sh-link { position: relative; }
    .style-mega .sh-item.drop > .sh-link::after { content: ''; height: 48px; left: -8px; position: absolute; right: -8px; top: 100%; }
}
.style-mega .sh-mega-title { color: var(--site-muted); font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; }
.style-mega .sh-sub-links { display: grid; gap: 4px 24px; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }
.sh-mega-main { display: flex; flex-direction: column; gap: 12px; }
/* With a feature card: the links on the left, the card on the right */
.style-mega .sh-sub.has-feature { align-items: stretch; flex-direction: row; gap: 40px; }
.style-mega .sh-sub.has-feature .sh-mega-main { flex: 1; min-width: 0; }
.style-mega .sh-sub.has-feature .sh-sub-links { align-content: start; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.style-mega .sh-sub.has-feature .sh-sublink { font-size: 17px; font-weight: 600; padding: 10px 12px; }
.sh-mega-all { color: var(--site-primary); font-size: 14px; font-weight: 700; margin-top: auto; padding: 0 12px; text-decoration: none; }
.sh-mega-all:hover { text-decoration: underline; text-underline-offset: 4px; }

/* Phones: the menu is a full-screen panel under the header bar. The logo and the button stay where they are,
   links are big at the top, and buttons and social links sit at the bottom. */
@container page (max-width: 720px) {
    .sh-toggle { display: inline-flex; }
    .sh-bar { flex-wrap: nowrap; padding-left: var(--site-gutter-phone, 24px); padding-right: var(--site-gutter-phone, 24px); }
    .style-centred .sh-bar { flex-direction: row; justify-content: space-between; padding: 0 var(--site-gutter-phone, 24px); }
    .sh-name, .sh-toggle { position: relative; z-index: 2; }
    /* A blurred or see-through header would trap the panel inside it, so it turns solid while the menu is open */
    .sh.menu-open { -webkit-backdrop-filter: none; backdrop-filter: none; background: var(--site-header-bg, var(--site-bg)); }
    .sh-nav, .pill .sh-nav {
        align-items: stretch; background: var(--site-header-bg, var(--site-bg)); border-radius: 0; box-sizing: border-box; display: flex; flex-direction: column; flex-wrap: nowrap; gap: 0;
        height: 100dvh; inset: 0; opacity: 0; overflow-y: auto; overscroll-behavior: contain; padding: 88px 24px calc(28px + env(safe-area-inset-bottom)); position: fixed;
        transform: translateY(-10px); transition: opacity .2s ease, transform .2s ease, visibility 0s linear .2s; visibility: hidden; z-index: 1;
    }
    .sh-nav.open { opacity: 1; transform: none; transition: opacity .2s ease, transform .2s ease; visibility: visible; }
    .sh-item { border-bottom: 1px solid color-mix(in srgb, currentcolor 10%, transparent); }
    /* Layout › Phone menu text size */
    .sh { --mm-link: 21px; --mm-sub: 17px; }
    .mm-small { --mm-link: 18px; --mm-sub: 16px; }
    .mm-large { --mm-link: 26px; --mm-sub: 18px; }
    .sh-link, .pill .sh-link { border-radius: 0; display: block; font-family: var(--site-heading-font); font-size: var(--mm-link); font-weight: 600; padding: 14px 0; }
    .pill .sh-link:not(.btn):hover, .pill .sh-link.router-link-exact-active:not(.btn) { background: none; }
    .sh-link.router-link-exact-active, .sh-link:hover { text-decoration: underline; text-decoration-color: var(--site-accent, currentcolor); text-decoration-thickness: 3px; text-underline-offset: 8px; }
    .drop > .sh-link::after { content: none; }
    .sh-sub, .style-mega .sh-sub { background: transparent; box-shadow: none; color: inherit; display: flex; left: auto; padding: 0 0 14px; position: static; right: auto; }
    .style-mega .sh-sub-links { display: flex; }
    .sh-sublink { color: inherit; font-size: var(--mm-sub); padding: 8px 0 8px 16px; }
    /* Layout › Sub-pages › Next level: an arrow beside the parent; its sub-pages replace the list, with Back */
    .mm-next .sh-item.drop { align-items: center; display: flex; flex-wrap: wrap; }
    .mm-next .sh-item.drop > .sh-link { flex: 1; }
    /* Also when hovered or focused: otherwise a phone's first tap only "hovers" (showing the list under the parent) and the arrow needs a second tap */
    .mm-next .sh-sub, .mm-next .sh-item:hover .sh-sub, .mm-next .sh-item:focus-within .sh-sub { display: none; }
    .sh-more { align-items: center; background: color-mix(in srgb, currentcolor 8%, transparent); border: 0; border-radius: 50%; color: inherit; cursor: pointer; display: inline-flex; flex: none; height: 40px; justify-content: center; padding: 0; width: 40px; }
    .sh-more:focus-visible, .sh-back:focus-visible { outline: 2px solid currentcolor; outline-offset: 2px; }
    .in-sub .sh-nav > :not(.sh-level2) { display: none; }
    .sh-level2 { display: flex; flex-direction: column; }
    .sh-back { align-items: center; align-self: flex-start; background: none; border: 0; color: inherit; cursor: pointer; display: inline-flex; font: inherit; font-size: 15px; font-weight: 600; gap: 4px; margin: 0 0 12px -4px; opacity: .75; padding: 8px 4px; }
    .sh-level2-title { border-bottom: 1px solid color-mix(in srgb, currentcolor 10%, transparent); font-size: 13px; font-weight: 700; letter-spacing: .06em; opacity: .7; padding: 0 0 10px; text-transform: uppercase; }
    .sh-level2 .sh-sublink { border-bottom: 1px solid color-mix(in srgb, currentcolor 10%, transparent); border-radius: 0; font-family: var(--site-heading-font); font-size: var(--mm-link); font-weight: 600; padding: 14px 0; }
    .sh-level2 .sh-all { font-weight: 700; }
    .mm-tinted .sh-level2 { color: var(--site-on-dark); }
    .mm-tinted .sh-nav > .sh-item.drop > .sh-link:not(.btn) { border-radius: 16px; }
    .mm-tinted .sh-more { background: color-mix(in srgb, var(--site-on-dark) 14%, transparent); color: var(--site-on-dark); margin-left: 8px; }
    .sh-sublink:hover { background: none; text-decoration: underline; }
    .sh-mega-title { display: none; }
    /* Phones: the feature card goes under the links (one-level lists), or at the end of the next level */
    .style-mega .sh-sub.has-feature { flex-direction: column; gap: 14px; }
    .sh-level2-feature { margin-top: 20px; }
    .sh-mega-all { display: none; }
    .sh-end { align-items: stretch; display: flex; flex-direction: column; gap: 18px; margin-top: auto; padding-top: 32px; }
    .sh-end .sh-item { border: 0; }
    .sh-end .sh-link.btn, .pill .sh-end .sh-link.btn { font-family: var(--site-body-font); font-size: 18px; margin: 0; padding: 16px 20px; text-align: center; }
    .sh-end .sh-soc { justify-content: center; margin: 0; }
    .sh-end .sh-soc :deep(.soc-link) { height: 48px; width: 48px; }
    .sh-end .sh-soc :deep(svg) { height: 24px; width: 24px; }
    @media (prefers-reduced-motion: reduce) { .sh-nav, .sh-nav.open { transform: none; transition: none; } }
    /* Header strip on phones: just the right-hand words, and the menu panel starts below it */
    .sh-strip-l { display: none; }
    .sh-strip-r { margin-left: 0; }
    .has-strip { --sh-strip-h: 35px; }
    .has-strip .sh-nav, .has-strip.pill .sh-nav { padding-top: calc(88px + var(--sh-strip-h)); }
    /* Layout › Phone menu › Coloured blocks: a dark panel under the header bar, each link a block in the next tint
       (the soft colour if there are no tints), and the button a full-width pill in the main colour */
    /* The panel sits behind the header bar, so its top keeps the header colour and the dark starts below the bar */
    .mm-tinted .sh-nav, .mm-tinted.pill .sh-nav { background: linear-gradient(var(--site-header-bg, var(--site-bg)) 0 calc(72px + var(--sh-strip-h, 0px)), var(--site-dark) 0); color: var(--site-on-dark); gap: 8px; padding-left: 18px; padding-right: 18px; }
    .mm-tinted.menu-open .sh-strip { position: relative; z-index: 3; }
    .mm-tinted .sh-nav > .sh-item { border: 0; }
    .mm-tinted .sh-nav > .sh-item > .sh-link:not(.btn), .mm-tinted.pill .sh-nav > .sh-item > .sh-link:not(.btn) { background: var(--site-tint-1, var(--site-surface)); border-radius: 16px; color: var(--site-tint-1-heading, var(--site-heading)); font-weight: var(--site-heading-weight, 800); line-height: 1.1; padding: 14px 18px; text-decoration: none; }
    .mm-tinted .sh-nav > .sh-item:nth-child(4n+2) > .sh-link:not(.btn) { background: var(--site-tint-2, var(--site-surface)); color: var(--site-tint-2-heading, var(--site-heading)); }
    .mm-tinted .sh-nav > .sh-item:nth-child(4n+3) > .sh-link:not(.btn) { background: var(--site-tint-3, var(--site-surface)); color: var(--site-tint-3-heading, var(--site-heading)); }
    .mm-tinted .sh-nav > .sh-item:nth-child(4n+4) > .sh-link:not(.btn) { background: var(--site-tint-4, var(--site-surface)); color: var(--site-tint-4-heading, var(--site-heading)); }
    .mm-tinted .sh-nav > .sh-item > .sh-link:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 3px; }
    .mm-tinted .sh-sub { padding-top: 8px; }
    .mm-tinted .sh-sublink { color: var(--site-on-dark); }
    .mm-tinted .sh-end { padding-top: 16px; }
    .mm-tinted .sh-end .sh-link.btn { --btn-bg: var(--site-primary); --btn-text: var(--site-primary-text); --btn-hover-bg: var(--site-primary); --btn-hover-text: var(--site-primary-text); border-radius: 999px; }
}
</style>
