<script setup lang="ts">
const props = defineProps<{ layout?: string, eyebrow?: string, heading?: string, text?: string, buttonLabel?: string, buttonUrl?: string, button2Label?: string, button2Url?: string, imageUrl?: string, imageAlt?: string, imageStyle?: string, badgeTitle?: string, badgeText?: string, tag?: string, shade?: string, overlay?: string, overlayStyle?: string, inset?: string, height?: string, shape?: string, button3Label?: string, button3Url?: string, chips?: string, chatName?: string, chatStatus?: string, chatAvatar?: string, chatMessages?: string, chatReplies?: string, sticker?: string, chipStyle?: string, side?: string, cardSide?: string, panel?: string, slides?: string }>()
const layout = computed(() => choice('hero', 'layout', props.layout))
const photo = computed(() => layout.value === 'photo')
// Words in a card over a full-width photo; half photo, half words; heading then a wide photo
const card = computed(() => layout.value === 'card')
const half = computed(() => layout.value === 'half')
const side = computed(() => choice('hero', 'side', props.side))
const cardSide = computed(() => choice('hero', 'cardSide', props.cardSide))
const panel = computed(() => choice('hero', 'panel', props.panel))
const chipStyle = computed(() => choice('hero', 'chipStyle', props.chipStyle))
const height = computed(() => choice('hero', 'height', props.height))
// The bottom edge cut into a point or a slant: coloured bands and photos only
const shape = computed(() => (layout.value === 'banner' || photo.value || card.value ? choice('hero', 'shape', props.shape) : ''))
// The overlay over the photo: how strong, what colour, and where it sits
const SHADE = { none: 0, light: 0.25, medium: 0.45, dark: 0.62, heavy: 0.8 } as const
const COLOUR = { black: '#000', dark: 'var(--site-dark)', primary: 'var(--site-primary)', accent: 'var(--site-accent)', light: 'var(--site-bg)' } as const
const overlayVars = computed(() => ({
    '--shade': SHADE[choice('hero', 'shade', props.shade) as keyof typeof SHADE] ?? 0.45,
    '--ov': COLOUR[choice('hero', 'overlay', props.overlay) as keyof typeof COLOUR] ?? '#000'
}))
const overlayStyle = computed(() => choice('hero', 'overlayStyle', props.overlayStyle))
const light = computed(() => photo.value && choice('hero', 'overlay', props.overlay) === 'light')
const inset = computed(() => (photo.value || card.value ? choice('hero', 'inset', props.inset) : 'none'))
// Side picture: as it is, or a rounded photo filling a tall frame (with an optional badge and tag over it)
const rounded = computed(() => choice('hero', 'imageStyle', props.imageStyle) === 'rounded')
const circle = computed(() => choice('hero', 'imageStyle', props.imageStyle) === 'circle')
// Tags under the buttons, and the chat preview (Layout › chat)
const chipList = computed(() => lines(props.chips, 8))
const chat = computed(() => layout.value === 'chat')
const messages = computed(() => lines(props.chatMessages, 6))
const replies = computed(() => linkLines(props.chatReplies, 6))
const initial = computed(() => (props.chatName || '').trim().charAt(0).toUpperCase())
const preview = inject<boolean>('blockPreview', false)
// Slideshow: the photo, then the pictures in a Media category, fading one into the next every 6 seconds
const library = inject<Ref<PortfolioImage[]>>('sitePortfolio', ref([]))
const slideUrls = computed(() => {
    if (!photo.value || !props.slides) return []
    const more = portfolioImages(library.value, { source: 'category', category: props.slides, onlyFavourites: false, count: 0 }).map(i => i.url)
    return [...new Set([props.imageUrl, ...more].filter((u): u is string => !!u))]
})
const slide = ref(0)
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    timer = setInterval(() => { if (slideUrls.value.length > 1) slide.value = (slide.value + 1) % slideUrls.value.length }, 6000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
    <section class="blk hero" :class="[`l-${layout}`, `h-${height}`, shape && `shape-${shape}`, photo && `ov-${overlayStyle}`, `inset-${inset}`, (layout === 'split' || half) && `side-${side}`, card && `card-${cardSide}`, half && `p-${panel}`, { 'h-screen': height === 'screen', 'ov-light': light, 'on-colour': layout === 'banner' || (photo && !light) }]" :style="photo ? overlayVars : undefined">
        <template v-if="slideUrls.length > 1">
            <img v-for="(u, i) in slideUrls" :key="u" :src="u" :alt="i === 0 ? imageAlt || '' : ''" class="bg slide" :class="{ on: slide === i }" :fetchpriority="i === 0 ? 'high' : 'low'" :loading="i === 0 ? 'eager' : 'lazy'">
        </template>
        <img v-else-if="(photo || card) && imageUrl" :src="imageUrl" :alt="imageAlt || ''" class="bg" fetchpriority="high">
        <div v-if="half" class="half-pic">
            <img v-if="imageUrl" :src="imageUrl" :alt="imageAlt || ''" fetchpriority="high">
            <span v-else class="frame-empty" aria-hidden="true">{{ preview ? 'Picture' : '' }}</span>
        </div>
        <div class="blk-inner" :class="{ split: layout === 'split' || chat }">
            <div class="words" :class="card && ['panel', `p-${panel}`]">
                <span v-if="sticker && layout === 'centred'" class="blk-sticker blk-tint-3 top-sticker">{{ sticker }}</span>
                <p v-if="eyebrow" class="blk-eyebrow"><EyebrowText :text="eyebrow" /></p>
                <h1 v-if="heading"><MarkText :text="heading" /></h1>
                <RichText :text="text" :full="false" class="blk-muted lead" />
                <div v-if="buttonLabel || button2Label || button3Label" class="blk-btns">
                    <a v-if="buttonLabel" class="blk-btn" :href="buttonUrl || '#'">{{ buttonLabel }}</a>
                    <a v-if="button2Label" class="blk-btn outline" :href="button2Url || '#'">{{ button2Label }}</a>
                    <a v-if="button3Label" class="blk-btn dark" :href="button3Url || '#'">{{ button3Label }}</a>
                </div>
                <ul v-if="chipList.length" class="hero-chips" :class="`chips-${chipStyle}`">
                    <li v-for="(c, i) in chipList" :key="i" :class="['tints', 'outline', 'solid'].includes(chipStyle) && ['blk-chip', chipStyle === 'tints' && tintClass(i)]">
                        <svg v-if="chipStyle === 'ticks'" class="tick" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>{{ c }}
                    </li>
                </ul>
            </div>
            <div v-if="layout === 'stacked'" class="stack-pic">
                <img v-if="imageUrl" :src="imageUrl" :alt="imageAlt || ''" fetchpriority="high">
                <span v-else class="frame-empty" aria-hidden="true">{{ preview ? 'Picture' : '' }}</span>
            </div>
            <!-- Chat preview: a taste of the contact chat, with quick replies that link on. Left out on phones. -->
            <div v-if="chat" class="art hc">
                <span v-if="tag" class="blk-sticker blk-tint-2 hc-sticker">{{ tag }}</span>
                <div class="hc-card">
                    <div class="hc-h">
                        <img v-if="chatAvatar" :src="chatAvatar" alt="" class="ava">
                        <span v-else class="ava" aria-hidden="true">{{ initial }}</span>
                        <span class="who"><b v-if="chatName">{{ chatName }}</b><small v-if="chatStatus">{{ chatStatus }}</small></span>
                    </div>
                    <div class="hc-b">
                        <p v-for="(m, i) in messages" :key="i" class="msg">{{ m }}</p>
                        <div v-if="replies.length" class="quick">
                            <a v-for="(r, i) in replies" :key="i" class="blk-chip" :class="tintClass(i)" :href="r.url || '#'">{{ r.label }}</a>
                        </div>
                    </div>
                </div>
            </div>
            <div v-if="layout === 'split'" class="art" :class="{ rounded, circle }">
                <!-- Round portrait: the tag and badge become tilted stickers on it -->
                <div v-if="circle" class="circ">
                    <img v-if="imageUrl" :src="imageUrl" :alt="imageAlt || ''" fetchpriority="high">
                    <span v-else class="circ-empty" aria-hidden="true">{{ preview ? 'Picture' : '' }}</span>
                    <span v-if="tag" class="blk-sticker blk-tint-1 st-a">{{ tag }}</span>
                    <span v-if="badgeTitle" class="blk-sticker st-b">{{ badgeTitle }}</span>
                </div>
                <div v-else-if="rounded" class="frame">
                    <img v-if="imageUrl" :src="imageUrl" :alt="imageAlt || ''" fetchpriority="high">
                    <span v-else class="frame-empty" aria-hidden="true">{{ preview ? 'Picture' : '' }}</span>
                    <p v-if="tag" class="tag">{{ tag }}</p>
                    <p v-if="badgeTitle || badgeText" class="badge">
                        <b v-if="badgeTitle">{{ badgeTitle }}</b>
                        <span v-if="badgeText">{{ badgeText }}</span>
                    </p>
                </div>
                <template v-else>
                    <img v-if="imageUrl" :src="imageUrl" :alt="imageAlt || ''" fetchpriority="high">
                    <div v-else class="art-empty" aria-hidden="true">Picture</div>
                </template>
            </div>
        </div>
    </section>
</template>

<style scoped>
.hero { padding: calc(var(--blk-pad, 72px) + 32px) 0 calc(var(--blk-pad, 72px) + 16px); position: relative; }
.words { display: flex; flex-direction: column; gap: 22px; }
h1 { color: var(--site-heading); font-family: var(--site-heading-font); font-size: var(--site-h1-size, clamp(40px, 6cqi, 64px)); text-transform: var(--site-heading-case, none); font-weight: var(--site-heading-weight, 800); letter-spacing: var(--site-h1-tracking, var(--site-heading-tracking, -.035em)); line-height: var(--site-h1-leading, 1.02); margin: 0; max-width: 16em; }
:deep(.lead) { font-size: 19px; max-width: 36em; }
.split { align-items: center; display: grid; gap: 56px; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); }
.art img { display: block; height: auto; max-height: 520px; object-fit: contain; width: 100%; }
/* Rounded photo: fills a tall frame, with a badge (bottom left) and a tag (top right) floating over its edges */
.rounded { justify-self: center; max-width: 440px; padding: 0 12px 0 20px; width: 100%; }
.frame { aspect-ratio: 4 / 5; position: relative; }
.frame > img, .frame-empty { border-radius: min(32px, calc(var(--site-card-radius) * 4)); display: block; height: 100%; max-height: none; object-fit: cover; width: 100%; }
.frame-empty { align-items: center; background: linear-gradient(150deg, color-mix(in srgb, var(--site-accent) 45%, var(--site-bg)), color-mix(in srgb, var(--site-primary) 30%, var(--site-bg))); color: var(--site-heading); display: flex; justify-content: center; }
.badge, .tag { margin: 0; position: absolute; }
.badge { background: #fff; border-radius: 18px; bottom: 28px; box-shadow: var(--site-card-ring, 0 2px 6px rgb(0 0 0 / 6%), 0 14px 36px rgb(0 0 0 / 12%)); display: flex; flex-direction: column; gap: 2px; left: -20px; max-width: 75%; padding: 14px 20px; }
.badge b { color: #1D2230; color: var(--site-dark); font-family: var(--site-heading-font); font-size: 24px; font-weight: var(--site-heading-weight, 800); line-height: 1.15; }
.badge span { color: #464D5F; font-size: 14px; line-height: 1.4; }
.tag { background: var(--site-dark); border-radius: 999px; color: var(--site-on-dark); font-size: 14px; font-weight: 700; padding: 8px 16px; right: -12px; top: 24px; }
/* Round portrait with stickers */
.circle { justify-self: center; max-width: 420px; position: relative; width: 100%; }
.circ { aspect-ratio: 1; position: relative; }
.circ > img, .circ-empty { aspect-ratio: 1; background: var(--site-tint-3, var(--site-surface)); border: var(--site-card-border, 0); border-radius: 50%; display: block; height: 100%; max-height: none; object-fit: cover; width: 100%; }
.circ-empty { align-items: center; color: var(--site-heading); display: flex; justify-content: center; }
.circ .blk-sticker { position: absolute; }
.st-a { --tilt: 5deg; left: -2%; top: 4%; }
.st-b { --tilt: -6deg; bottom: 6%; right: -2%; }
/* Sticker above a centred heading (a 404 page, say) */
.words .top-sticker { --tilt: -4deg; align-self: center; font-family: var(--site-heading-font); font-size: 22px; font-weight: var(--site-heading-weight, 800); margin-bottom: 2px; }
/* Tags under the buttons: tinted pills, outlined pills, pills in the main colour, ticks, or words with dots between */
.hero-chips { display: flex; flex-wrap: wrap; gap: 8px; list-style: none; margin: 6px 0 0; padding: 0; }
.l-centred .hero-chips, .l-stacked .hero-chips, .card-centre .hero-chips { justify-content: center; }
.l-banner .hero-chips, .l-photo:not(.ov-left) .hero-chips { justify-content: center; }
.chips-solid .blk-chip { background: var(--site-primary); border-color: var(--site-primary); color: var(--site-primary-text); }
.chips-ticks { gap: 8px 22px; }
.chips-ticks li { align-items: center; color: var(--site-heading); display: inline-flex; font-size: 15px; font-weight: 600; gap: 7px; }
.chips-ticks .tick { color: var(--site-primary-ink, var(--site-primary)); flex: none; }
.chips-dots { gap: 6px 0; }
.chips-dots li { color: var(--site-heading); font-size: 15px; font-weight: 600; }
.chips-dots li + li::before { color: var(--site-primary-ink, var(--site-primary)); content: '·'; font-weight: 800; padding: 0 10px; }
.on-colour .chips-ticks li, .on-colour .chips-dots li, .on-colour .chips-ticks .tick, .on-colour .chips-dots li + li::before { color: inherit; }
.on-colour .chips-outline .blk-chip { background: transparent; border-color: currentColor; color: inherit; }

/* Picture on the left (side by side) */
.split.side-left, .side-left .split { grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); }
.side-left .split .art { order: -1; }

/* Colour behind the words (half and half, and the card): the same colours as a section's background */
.p-soft { background: var(--site-surface); }
.p-page { background: var(--site-bg); }
.p-dark { background: var(--site-dark); color: var(--site-on-dark); --site-heading: var(--site-on-dark); --site-text: var(--site-on-dark); --site-muted: var(--site-on-dark); --site-primary: var(--site-on-dark); --site-primary-text: var(--site-dark); --site-primary-ink: var(--site-on-dark); --site-surface: rgb(255 255 255 / 8%); }
.p-primary { background: var(--theme-primary, var(--site-primary)); color: var(--theme-primary-text, var(--site-primary-text)); --site-heading: var(--theme-primary-text); --site-text: var(--theme-primary-text); --site-muted: var(--theme-primary-text); --site-primary: var(--theme-primary-text); --site-primary-text: var(--theme-primary); --site-primary-ink: var(--theme-primary-text); --site-surface: rgb(255 255 255 / 10%); }

/* Half photo, half words: the photo fills one half edge to edge */
.l-half { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); min-height: 560px; padding: 0; }
.l-half.h-tall, .l-half.h-screen { display: grid; }
.l-half.h-short { min-height: 380px; padding: 0; }
.half-pic { position: relative; }
.half-pic img, .half-pic .frame-empty { display: block; height: 100%; inset: 0; object-fit: cover; position: absolute; width: 100%; }
.side-left .half-pic { order: -1; }
.side-right .half-pic { order: 2; }
.l-half > .blk-inner { justify-content: center; margin: 0; max-width: none; padding: calc(var(--blk-pad, 72px) + 24px) clamp(28px, 6cqi, 88px); }
.l-half .words { max-width: 560px; }
/* Words on the left: start where the rest of the page's content starts */
.side-right.l-half > .blk-inner { padding-left: max(28px, calc((100cqi - var(--site-width, 1120px)) / 2 + var(--site-gutter, 24px))); }

/* Words in a card over a full-width photo */
.l-card { background: var(--site-dark); display: flex; flex-direction: column; justify-content: center; min-height: 560px; overflow: hidden; }
.l-card .bg { height: 100%; inset: 0; object-fit: cover; position: absolute; width: 100%; z-index: 0; }
.l-card .blk-inner { position: relative; width: 100%; z-index: 2; }
.l-card .panel { border-radius: min(28px, calc(var(--site-card-radius) * 3)); box-shadow: 0 24px 60px rgb(0 0 0 / 22%); max-width: 540px; padding: clamp(28px, 4cqi, 48px); }
.card-centre .panel { align-items: center; align-self: center; text-align: center; }
.card-right .panel { align-self: flex-end; }
.l-card h1 { font-size: var(--site-h1-size-card, clamp(34px, 4.6cqi, 52px)); }
.l-card.h-short { min-height: 380px; }

/* Heading, then a wide photo underneath */
.l-stacked .words { align-items: center; margin: 0 auto; text-align: center; }
.l-stacked h1, .l-stacked :deep(.lead) { margin-left: auto; margin-right: auto; }
.stack-pic { margin-top: 36px; }
.stack-pic img, .stack-pic .frame-empty { aspect-ratio: 21 / 9; border-radius: min(32px, calc(var(--site-card-radius) * 3)); display: block; object-fit: cover; width: 100%; }
.blk-btn.dark { --btn-bg: var(--site-dark); --btn-text: var(--site-on-dark); --btn-hover-bg: var(--site-primary); --btn-hover-text: var(--site-primary-text); }
/* Chat preview */
.hc { padding: 24px 12px 12px 0; position: relative; }
.hc-sticker { --tilt: 6deg; position: absolute; right: 0; top: 0; z-index: 1; }
.hc-card { background: var(--site-bg); border: var(--site-card-border, 1.5px solid color-mix(in srgb, var(--site-text) 18%, transparent)); border-radius: calc(var(--site-card-radius) + 10px); box-shadow: var(--site-shadow, 0 18px 40px rgb(0 0 0 / 10%)); overflow: hidden; }
.hc-h { align-items: center; background: var(--site-surface); border-bottom: var(--site-card-border, 1.5px solid color-mix(in srgb, var(--site-text) 12%, transparent)); display: flex; gap: 12px; padding: 14px 18px; }
.hc .ava { align-items: center; background: var(--site-tint-3, var(--site-accent)); border-radius: 50%; color: var(--site-tint-3-text, var(--site-accent-text)); display: grid; flex: none; font-weight: 700; height: 40px; object-fit: cover; place-items: center; width: 40px; }
.who { display: flex; flex-direction: column; }
.who b { color: var(--site-heading); font-size: 16px; }
.who small { color: var(--site-muted); font-size: 13px; }
.hc-b { display: flex; flex-direction: column; gap: 10px; padding: 20px 18px; }
.msg { align-self: flex-start; background: var(--site-surface); border-radius: 16px 16px 16px 4px; font-size: 15px; line-height: 1.5; max-width: 85%; padding: 10px 14px; }
.quick { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; }
/* Short: an intro at the top of a page */
.h-short { padding: 48px 0 32px; }
.art-empty { align-items: center; aspect-ratio: 4 / 3; background: var(--site-surface); border-radius: var(--site-card-radius); color: var(--site-muted); display: flex; justify-content: center; }
.l-centred .words { align-items: center; margin: 0 auto; text-align: center; }
.l-centred h1, .l-centred :deep(.lead) { margin-left: auto; margin-right: auto; }
.l-banner { background: var(--site-primary); color: var(--site-primary-text); text-align: center; }
.l-banner .words, .l-photo .words { align-items: center; }
.l-banner h1, .l-banner :deep(.lead), .l-banner .blk-eyebrow { color: var(--site-primary-text); margin-left: auto; margin-right: auto; }
/* Buttons on the coloured band and on photos: the “on dark or coloured backgrounds” set (.on-colour, blocks.css) */
.l-banner { --btn-outline: var(--site-primary-text); --btn-outline-hover-text: var(--site-primary-text); --btn-outline-hover-bg: rgb(0 0 0 / 12%); }
.l-photo.on-colour { --btn-outline: #fff; --btn-outline-hover-text: #fff; --btn-outline-hover-bg: rgb(255 255 255 / 16%); }

/* Words over a photo: the photo fills the section, darkened so white words read well */
.l-photo { background: var(--site-dark); color: #fff; overflow: hidden; text-align: center; }
.l-photo .bg { height: 100%; inset: 0; object-fit: cover; position: absolute; width: 100%; z-index: 0; }
/* The overlay: a colour at the chosen strength, all over or gathered where the words are */
.l-photo::before { background: var(--ov, #000); content: ''; inset: 0; opacity: var(--shade, .45); position: absolute; z-index: 1; }
.ov-middle::before { background: radial-gradient(ellipse 75% 70% at 50% 50%, var(--ov, #000) 35%, color-mix(in srgb, var(--ov, #000) 30%, transparent) 100%); opacity: min(1, calc(var(--shade, .45) * 1.35)); }
.ov-bottom::before { background: linear-gradient(to top, var(--ov, #000) 20%, color-mix(in srgb, var(--ov, #000) 15%, transparent) 95%); opacity: min(1, calc(var(--shade, .45) * 1.35)); }
.ov-left::before { background: linear-gradient(to right, var(--ov, #000) 22%, color-mix(in srgb, var(--ov, #000) 10%, transparent) 88%); opacity: min(1, calc(var(--shade, .45) * 1.5)); }
.l-photo .blk-inner { position: relative; z-index: 2; }
/* Words on the left, over the strong side of the overlay */
.ov-left { text-align: left; }
.ov-left .words { align-items: flex-start; }
.ov-left.l-photo h1, .ov-left.l-photo :deep(.lead), .ov-left.l-photo .blk-eyebrow { margin-left: 0; }
.ov-left.l-photo h1 { max-width: 13em; }
.l-photo h1, .l-photo :deep(.lead), .l-photo .blk-eyebrow { color: #fff; margin-left: auto; margin-right: auto; }
.l-photo h1 { max-width: 20em; }
/* A light overlay: dark words and a dark button */
.ov-light.l-photo h1, .ov-light.l-photo :deep(.lead) { color: var(--site-heading); }
.ov-light.l-photo .blk-eyebrow { color: var(--site-text); }
/* A gap around the photo */
.inset-small { margin: 16px; }
.inset-large { margin: 32px; }
.h-tall { min-height: min(78vh, 760px); }
.h-tall, .l-photo.h-screen { display: flex; flex-direction: column; justify-content: center; }
.h-normal.l-photo { min-height: 460px; display: flex; flex-direction: column; justify-content: center; }

/* Bottom edge: a V or a slant cut out of the section */
.shape-point { clip-path: polygon(0 0, 100% 0, 100% calc(100% - var(--cut)), 50% 100%, 0 calc(100% - var(--cut))); padding-bottom: calc(var(--blk-pad, 72px) + 16px + var(--cut)); }
.shape-slant { clip-path: polygon(0 0, 100% 0, 100% calc(100% - var(--cut)), 0 100%); padding-bottom: calc(var(--blk-pad, 72px) + 16px + var(--cut)); }
.hero { --cut: clamp(28px, 5cqi, 72px); }
@container site (max-width: 800px) {
    .split { gap: 32px; grid-template-columns: minmax(0, 1fr); }
    .rounded { max-width: 380px; padding: 0 8px 0 12px; }
    .badge { bottom: 18px; left: -12px; padding: 12px 16px; }
    .badge b { font-size: 20px; }
    .tag { right: -8px; top: 16px; }
    .h-normal.l-photo { min-height: 380px; }
    .l-chat .hc { display: none; }
    .split.side-left, .side-left .split { grid-template-columns: minmax(0, 1fr); }
    .side-left .split .art { order: 0; }
    .l-half { grid-template-columns: minmax(0, 1fr); min-height: 0; }
    /* Phones: the photo always on top */
    .l-half .half-pic, .side-left .half-pic, .side-right .half-pic { aspect-ratio: 4 / 3; order: -1; }
    .l-half > .blk-inner, .side-right.l-half > .blk-inner { padding: 40px var(--site-gutter-phone, 24px) 48px; }
    .l-card { min-height: 0; padding: 120px 0 24px; }
    .l-card .panel { max-width: none; }
    .stack-pic img, .stack-pic .frame-empty { aspect-ratio: 4 / 3; }
    .circle { max-width: 320px; }
    .inset-small { margin: 8px; }
    .inset-large { margin: 14px; }
}
/* Phones: a little more room between the words and the buttons */
@container site (max-width: 600px) { .words > .blk-btns { margin-top: 12px; } }
.l-photo .bg.slide { opacity: 0; transition: opacity 1.2s ease; }
.l-photo .bg.slide.on { opacity: 1; }
</style>
