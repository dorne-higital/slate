<script setup lang="ts">
// Slate's own site header, with mega menus for Features and Who it's for.
// Menus are <details>, so they open before (or without) JavaScript; script just tidies up closing them.
const MENU: Record<string, { icon: string, blurb: string }> = {
    '/features/editor': { icon: 'star', blurb: 'Build pages from ready-made blocks, and go back to any version' },
    '/features/design': { icon: 'heart', blurb: 'Colours, fonts, photo heroes, headers and footers' },
    '/features/domains-and-email': { icon: 'globe', blurb: 'Buy or connect a domain, with free email forwarding' },
    '/features/forms': { icon: 'chat', blurb: 'Quote and contact forms with an inbox and spam protection' },
    '/features/seo': { icon: 'chart', blurb: 'A health check that shows what to fix to get found' },
    '/features/integrations': { icon: 'bolt', blurb: 'Analytics, booking, WhatsApp, Mailchimp and more' },
    '/websites-for/trades': { icon: 'shield', blurb: 'Plumbers, electricians, builders and decorators' },
    '/websites-for/salons-and-clinics': { icon: 'heart', blurb: 'Hair, beauty, therapists and clinics' },
    '/websites-for/shops-and-cafes': { icon: 'gift', blurb: 'Local shops, cafés, bakeries and makers' },
    '/websites-for/restaurants-and-pubs': { icon: 'calendar', blurb: 'Restaurants, pubs, takeaways and tearooms' },
    '/websites-for/clubs-and-charities': { icon: 'people', blurb: 'Sports clubs, charities and community groups' },
    '/websites-for/freelancers-and-studios': { icon: 'camera', blurb: 'Designers and agencies building client sites' }
}
const withMeta = (pages: MarketingPage[]) => pages.map(p => ({ ...p, ...MENU[p.path]! }))
const features = withMeta(marketingSections('features').filter(p => p.path !== '/features'))
const sectors = withMeta(marketingSections('for').filter(p => p.path !== '/websites-for'))
const compare = marketingSections('compare')
// Bound, not literal: the poster is a static file made by the demo recorder, not a bundled asset
const tourPoster = '/videos/tour.webp'

const { me } = useMe()
const dashboard = computed(() => me.value?.isPlatformAdmin ? '/admin' : me.value?.sites[0] ? `/sites/${me.value.sites[0].id}` : '/sites')

const root = ref<HTMLElement>()

// Phone menu: a top level, and Features / Who it's for each on their own screen with a way back
type MobView = 'main' | 'features' | 'for'
const mobView = ref<MobView>('main')
const mobMenu = ref<HTMLDetailsElement>()
const featuresBtn = ref<HTMLButtonElement>()
const sectorsBtn = ref<HTMLButtonElement>()
const backBtn = ref<HTMLButtonElement>()
function openMob(view: Exclude<MobView, 'main'>) {
    mobView.value = view
    nextTick(() => backBtn.value?.focus())
}
function backMob() {
    const from = mobView.value
    mobView.value = 'main'
    nextTick(() => (from === 'features' ? featuresBtn.value : sectorsBtn.value)?.focus())
}
// Any link in the phone menu closes it, even one to the page you're already on (no route change to catch)
function onSheetClick(e: MouseEvent) {
    if ((e.target as Element).closest('a')) closeAll()
}
function onMobToggle(e: Event) {
    onToggle(e)
    const open = !!mobMenu.value?.open
    if (!open) mobView.value = 'main'
    // Full-screen menu: the page behind shouldn't scroll
    document.documentElement.style.overflow = open ? 'hidden' : ''
}
const closeAll = () => root.value?.querySelectorAll('details[open]').forEach(d => d.removeAttribute('open'))
const route = useRoute()
watch(() => route.fullPath, closeAll)
// Only one menu open at a time
function onToggle(e: Event) {
    const d = e.target as HTMLDetailsElement
    if (d.open) root.value?.querySelectorAll('details[open]').forEach(o => o !== d && o.removeAttribute('open'))
}
function outside(e: MouseEvent) {
    // composedPath is fixed when the tap happens: the tapped button may already have been swapped out
    // (opening a phone sub-menu replaces it), so checking e.target against the page now would get it wrong
    if (root.value && !e.composedPath().includes(root.value)) closeAll()
}
function onKey(e: KeyboardEvent) {
    if (e.key !== 'Escape') return
    // In a phone sub-menu, Escape goes back a level first
    if (mobMenu.value?.open && mobView.value !== 'main') backMob()
    else closeAll()
}
onMounted(() => {
    document.addEventListener('click', outside)
    document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
    document.documentElement.style.overflow = ''
    document.removeEventListener('click', outside)
    document.removeEventListener('keydown', onKey)
})
</script>

<template>
    <header ref="root" class="mk-top">
        <div class="mk-wrap mk-bar">
            <NuxtLink to="/" aria-label="Slate home" class="home"><BrandMark /></NuxtLink>

            <nav class="links" aria-label="Main">
                <details class="dd" @toggle="onToggle">
                    <summary>Features <span class="car" aria-hidden="true" /></summary>
                    <div class="mega">
                        <div class="mk-wrap mega-in">
                            <div class="col">
                                <p class="mh">What’s included</p>
                                <div class="items two">
                                    <NuxtLink v-for="f in features" :key="f.path" :to="f.path" class="mi">
                                        <span class="ic"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path :d="showcaseIcon(f.icon)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
                                        <span class="mt"><b>{{ f.navLabel }}</b><span>{{ f.blurb }}</span></span>
                                    </NuxtLink>
                                </div>
                            </div>
                            <NuxtLink to="/features" class="feature-tile">
                                <span class="ft-shot" aria-hidden="true">
                                    <img :src="tourPoster" alt="" loading="lazy" @error="($event.target as HTMLImageElement).style.visibility = 'hidden'">
                                    <span class="ft-play"><svg width="14" height="14" viewBox="0 0 14 14"><path d="M3 1.5l9 5.5-9 5.5z" fill="currentColor" /></svg></span>
                                </span>
                                <b>See everything Slate does</b>
                                <span>A one-minute tour, from your first login to a live website.</span>
                                <span class="arrow">All features →</span>
                            </NuxtLink>
                        </div>
                    </div>
                </details>

                <details class="dd" @toggle="onToggle">
                    <summary>Who it’s for <span class="car" aria-hidden="true" /></summary>
                    <div class="mega">
                        <div class="mk-wrap mega-in">
                            <div class="col">
                                <p class="mh">Made for</p>
                                <div class="items two">
                                    <NuxtLink v-for="s in sectors" :key="s.path" :to="s.path" class="mi">
                                        <span class="ic"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path :d="showcaseIcon(s.icon)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
                                        <span class="mt"><b>{{ s.navLabel }}</b><span>{{ s.blurb }}</span></span>
                                    </NuxtLink>
                                </div>
                            </div>
                            <div class="side">
                                <NuxtLink to="/websites-for" class="cmp all-biz">Every kind of business <span aria-hidden="true">→</span></NuxtLink>
                                <p class="mh">Moving from somewhere else?</p>
                                <NuxtLink v-for="c in compare" :key="c.path" :to="c.path" class="cmp">{{ c.navLabel }} <span aria-hidden="true">→</span></NuxtLink>
                                <NuxtLink to="/guides" class="cmp muted-link">Guides for small business websites <span aria-hidden="true">→</span></NuxtLink>
                            </div>
                        </div>
                    </div>
                </details>

                <NuxtLink to="/pricing" class="nl">Pricing</NuxtLink>
                <NuxtLink to="/bespoke" class="nl">Bespoke</NuxtLink>
                <NuxtLink to="/guides" class="nl">Guides</NuxtLink>
            </nav>

            <div class="acts">
                <NuxtLink v-if="me" :to="dashboard" class="btn btn-lichen">Go to your sites</NuxtLink>
                <template v-else>
                    <NuxtLink to="/login" class="nl login">Log in</NuxtLink>
                    <NuxtLink to="/get-started" class="btn btn-lichen">Get started</NuxtLink>
                </template>

                <details ref="mobMenu" class="dd mob" @toggle="onMobToggle">
                    <summary aria-label="Menu"><span class="burger" aria-hidden="true"><i /><i /><i /></span></summary>
                    <div class="sheet" role="dialog" aria-modal="true" aria-label="Menu" @click="onSheetClick">
                        <div class="sheet-top">
                            <NuxtLink to="/" aria-label="Slate home" class="home"><BrandMark /></NuxtLink>
                            <button type="button" class="close" aria-label="Close menu" @click="closeAll"><span aria-hidden="true" /></button>
                        </div>
                        <div class="sheet-body">
                        <!-- Top level: sections open their own screen -->
                        <div v-if="mobView === 'main'" class="mv">
                            <button ref="featuresBtn" type="button" class="mi drill" @click="openMob('features')"><b>Features</b><span class="chev-r" aria-hidden="true" /></button>
                            <button ref="sectorsBtn" type="button" class="mi drill" @click="openMob('for')"><b>Who it’s for</b><span class="chev-r" aria-hidden="true" /></button>
                            <NuxtLink to="/pricing" class="mi plain"><b>Pricing</b></NuxtLink>
                            <NuxtLink to="/bespoke" class="mi plain"><b>Bespoke websites</b></NuxtLink>
                            <NuxtLink to="/guides" class="mi plain"><b>Guides</b></NuxtLink>
                            <NuxtLink v-if="!me" to="/login" class="mi plain"><b>Log in</b></NuxtLink>
                        </div>
                        <!-- One section on its own, with a way back -->
                        <div v-else class="mv sub">
                            <button ref="backBtn" type="button" class="back" @click="backMob"><span class="chev-l" aria-hidden="true" />Menu</button>
                            <p class="mh">{{ mobView === 'features' ? 'Features' : 'Who it’s for' }}</p>
                            <NuxtLink v-for="f in (mobView === 'features' ? features : sectors)" :key="f.path" :to="f.path" class="mi">
                                <span class="ic"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path :d="showcaseIcon(f.icon)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
                                <span class="mt"><b>{{ f.navLabel }}</b><span>{{ f.blurb }}</span></span>
                            </NuxtLink>
                            <NuxtLink v-if="mobView === 'features'" to="/features" class="mi plain all">All features →</NuxtLink>
                            <template v-else>
                                <NuxtLink to="/websites-for" class="mi plain all">Every kind of business →</NuxtLink>
                                <p class="mh">Moving from somewhere else?</p>
                                <NuxtLink v-for="c in compare" :key="c.path" :to="c.path" class="mi plain">{{ c.navLabel }}</NuxtLink>
                            </template>
                        </div>
                        </div>
                        <div class="sheet-foot">
                            <NuxtLink v-if="me" :to="dashboard" class="btn btn-lichen btn-xl">Go to your sites</NuxtLink>
                            <template v-else>
                                <NuxtLink to="/get-started" class="btn btn-lichen btn-xl">Get started</NuxtLink>
                                <span>We build it with you. {{ TRIAL_DAYS }} days free.</span>
                            </template>
                        </div>
                    </div>
                </details>
            </div>
        </div>
    </header>
</template>

<style scoped>
.mk-top { background: rgb(247 248 250 / 94%); backdrop-filter: blur(10px); border-bottom: 1px solid var(--line-soft); position: sticky; top: 0; z-index: 50; }
/* A blur makes fixed children position inside the header, so drop it while the full-screen menu is open */
.mk-top:has(.mob[open]) { backdrop-filter: none; }
.mk-bar { align-items: center; display: flex; gap: 24px; min-height: 72px; }
.home { text-decoration: none; }
.links { align-items: center; display: flex; flex: 1; gap: 4px; margin-left: 16px; }
.nl, summary { border-radius: var(--radius); color: var(--quarry); cursor: pointer; font-size: 15px; font-weight: 600; padding: 10px 12px; text-decoration: none; }
.nl:hover, summary:hover, details[open] > summary { background: var(--mist); }
.nl.router-link-active { text-decoration: underline; text-underline-offset: 5px; }
summary { align-items: center; display: flex; gap: 7px; list-style: none; user-select: none; }
summary::-webkit-details-marker { display: none; }
summary:focus-visible, .nl:focus-visible, .mi:focus-visible { outline: 3px solid var(--lichen-focus); outline-offset: 1px; }
.car { border-bottom: 2px solid currentColor; border-right: 2px solid currentColor; height: 7px; margin-top: -4px; transform: rotate(45deg); transition: transform .18s, margin .18s; width: 7px; }
details[open] .car { margin-top: 3px; transform: rotate(225deg); }

/* Mega panel: full width under the header bar */
.links .dd { position: static; }
.mega { animation: drop .18s ease-out; background: var(--white); border-bottom: 1px solid var(--line); box-shadow: 0 24px 48px -16px rgb(46 52 69 / 22%); left: 0; position: absolute; right: 0; top: 100%; }
.mega::before { background: linear-gradient(90deg, var(--heather), var(--lichen)); content: ''; display: block; height: 3px; }
.mega-in { display: grid; gap: 40px; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); padding-bottom: 32px; padding-top: 28px; }
@keyframes drop { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
.mh { color: var(--text-muted); font-size: 12px; font-weight: 700; letter-spacing: .08em; margin: 0 0 12px; text-transform: uppercase; }
.items { display: grid; gap: 4px; }
.items.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.mi { align-items: flex-start; border-radius: 10px; color: var(--quarry); display: flex; gap: 14px; padding: 12px; text-decoration: none; transition: background .12s; }
.mi:hover { background: var(--paper); }
.mi:hover .ic { background: var(--quarry); color: var(--lichen); }
.ic { align-items: center; background: var(--mist); border-radius: 9px; color: var(--heather); display: flex; flex: none; height: 40px; justify-content: center; transition: background .12s, color .12s; width: 40px; }
.mt { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.mt b { font-size: 15.5px; }
.mt span { color: var(--text-muted); font-size: 14px; line-height: 1.4; }

.feature-tile { background: var(--quarry); border-radius: 12px; color: #c3c8d1; display: flex; flex-direction: column; gap: 6px; padding: 14px 14px 18px; text-decoration: none; }
.feature-tile b { color: var(--white); font-size: 17px; margin-top: 8px; }
.feature-tile span { font-size: 14px; line-height: 1.45; }
.feature-tile .arrow { color: var(--lichen); font-weight: 700; margin-top: 4px; }
.feature-tile:hover .arrow { text-decoration: underline; text-underline-offset: 4px; }
.ft-shot { aspect-ratio: 16 / 9; background: linear-gradient(135deg, #3b4256, #5b5773); border-radius: 8px; display: block; overflow: hidden; position: relative; }
.ft-shot img { height: 100%; object-fit: cover; width: 100%; }
.ft-play { align-items: center; background: var(--lichen); border-radius: 50%; color: var(--quarry); display: flex; height: 40px; justify-content: center; left: 50%; position: absolute; top: 50%; transform: translate(-50%, -50%); width: 40px; }

.side { background: var(--paper); border-radius: 12px; display: flex; flex-direction: column; padding: 18px 18px 12px; }
.cmp { border-top: 1px solid var(--line-soft); color: var(--quarry); display: flex; font-size: 15px; font-weight: 600; justify-content: space-between; padding: 12px 2px; text-decoration: none; }
.cmp:first-of-type { border-top: 0; }
.cmp:hover { color: var(--heather); }
.cmp:hover span { transform: translateX(3px); }
.cmp span { transition: transform .12s; }
.muted-link { color: var(--text-body); font-weight: 500; }
.all-biz { border-bottom: 1px solid var(--line); border-top: 0; color: var(--heather); margin-bottom: 14px; padding-top: 0; }

.acts { align-items: center; display: flex; gap: 8px; margin-left: auto; }
.mob { display: none; position: relative; }
.burger { display: flex; flex-direction: column; gap: 4px; width: 20px; }
.burger i { background: currentColor; border-radius: 2px; height: 2px; }
.sheet { animation: slide-in .28s cubic-bezier(.2, .8, .2, 1); background: var(--white); display: flex; flex-direction: column; inset: 0; position: fixed; z-index: 100; }
@keyframes slide-in { from { transform: translateX(100%); } to { transform: none; } }
.sheet-top { align-items: center; border-bottom: 1px solid var(--line-soft); display: flex; flex: none; justify-content: space-between; min-height: 72px; padding: 0 16px; }
.close { align-items: center; background: var(--mist); border: 0; border-radius: 50%; cursor: pointer; display: flex; height: 44px; justify-content: center; position: relative; width: 44px; }
.close span::before, .close span::after { background: var(--quarry); border-radius: 2px; content: ''; height: 2px; left: 12px; position: absolute; top: 21px; width: 20px; }
.close span::before { transform: rotate(45deg); }
.close span::after { transform: rotate(-45deg); }
.close:focus-visible { outline: 3px solid var(--lichen-focus); }
.sheet-body { flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 12px 8px; }
.sheet-foot { border-top: 1px solid var(--line-soft); display: flex; flex: none; flex-direction: column; gap: 8px; padding: 16px 16px calc(16px + env(safe-area-inset-bottom)); text-align: center; }
.sheet-foot span { color: var(--text-muted); font-size: 14px; }
.sheet .mh { margin: 18px 12px 6px; }
.sheet .mv > .mi { border-bottom: 1px solid var(--line-soft); border-radius: 0; }
.sheet .drill, .sheet .mi.plain { font-size: 20px; justify-content: center; min-height: 60px; padding: 0 12px; }
.sheet .drill { justify-content: space-between; }
.sheet .mi.plain { align-items: flex-start; flex-direction: column; }
.sheet .sub .mi.plain { font-size: 17px; font-weight: 600; min-height: 48px; }
.sheet .drill b, .sheet .mi.plain b { font-size: 20px; font-weight: 700; }
.sheet .sub .mi { border-bottom: 0; border-radius: 10px; padding: 12px; }
.sheet .sub .mt b { font-size: 17px; }
.mi.plain { padding: 10px 12px; }
.mv { display: flex; flex-direction: column; }
.sub { animation: slide .2s ease-out; }
@keyframes slide { from { opacity: 0; transform: translateX(40px); } to { opacity: 1; transform: none; } }
.drill { align-items: center; background: none; border: 0; cursor: pointer; font: inherit; justify-content: space-between; padding: 14px 12px; text-align: left; width: 100%; }
.drill b { font-size: 16px; }
.chev-r, .chev-l { border-bottom: 2px solid currentColor; border-right: 2px solid currentColor; display: inline-block; height: 8px; width: 8px; }
.chev-r { color: var(--text-muted); transform: rotate(-45deg); }
.chev-l { margin-right: 10px; transform: rotate(135deg); }
.back { align-items: center; background: none; border: 0; border-bottom: 1px solid var(--line-soft); color: var(--quarry); cursor: pointer; display: flex; font: inherit; font-size: 15px; font-weight: 700; margin-bottom: 4px; padding: 12px; text-align: left; }
.back:hover, .drill:hover { background: var(--paper); }
.back:focus-visible, .drill:focus-visible { outline: 3px solid var(--lichen-focus); }
.sub .mi { align-items: flex-start; }
.sub .mt span { font-size: 13.5px; }
.all { color: var(--heather); font-weight: 700; }

@media (prefers-reduced-motion: reduce) { .mega, .sheet, .sub { animation: none; } }
@media (max-width: 960px) {
    .links { display: none; }
    .mob { display: block; }
}
@media (max-width: 480px) {
    .login { display: none; }
    .mk-bar { gap: 8px; }
}
</style>
