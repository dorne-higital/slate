<script setup lang="ts">
const props = defineProps<{ layout?: string, eyebrow?: string, heading?: string, text?: string, buttonLabel?: string, buttonUrl?: string, button2Label?: string, button2Url?: string, imageUrl?: string, imageAlt?: string, imageStyle?: string, badgeTitle?: string, badgeText?: string, tag?: string, shade?: string, overlay?: string, overlayStyle?: string, inset?: string, height?: string, shape?: string }>()
const layout = computed(() => choice('hero', 'layout', props.layout))
const photo = computed(() => layout.value === 'photo')
const height = computed(() => choice('hero', 'height', props.height))
// The bottom edge cut into a point or a slant: coloured bands and photos only
const shape = computed(() => (layout.value === 'banner' || photo.value ? choice('hero', 'shape', props.shape) : ''))
// The overlay over the photo: how strong, what colour, and where it sits
const SHADE = { none: 0, light: 0.25, medium: 0.45, dark: 0.62, heavy: 0.8 } as const
const COLOUR = { black: '#000', dark: 'var(--site-dark)', primary: 'var(--site-primary)', accent: 'var(--site-accent)', light: 'var(--site-bg)' } as const
const overlayVars = computed(() => ({
    '--shade': SHADE[choice('hero', 'shade', props.shade) as keyof typeof SHADE] ?? 0.45,
    '--ov': COLOUR[choice('hero', 'overlay', props.overlay) as keyof typeof COLOUR] ?? '#000'
}))
const overlayStyle = computed(() => choice('hero', 'overlayStyle', props.overlayStyle))
const light = computed(() => photo.value && choice('hero', 'overlay', props.overlay) === 'light')
const inset = computed(() => (photo.value ? choice('hero', 'inset', props.inset) : 'none'))
// Side picture: as it is, or a rounded photo filling a tall frame (with an optional badge and tag over it)
const rounded = computed(() => choice('hero', 'imageStyle', props.imageStyle) === 'rounded')
const preview = inject<boolean>('blockPreview', false)
</script>

<template>
    <section class="blk hero" :class="[`l-${layout}`, `h-${height}`, shape && `shape-${shape}`, photo && `ov-${overlayStyle}`, `inset-${inset}`, { 'h-screen': height === 'screen', 'ov-light': light }]" :style="photo ? overlayVars : undefined">
        <img v-if="photo && imageUrl" :src="imageUrl" :alt="imageAlt || ''" class="bg" fetchpriority="high">
        <div class="blk-inner" :class="{ split: layout === 'split' }">
            <div class="words">
                <p v-if="eyebrow" class="blk-eyebrow">{{ eyebrow }}</p>
                <h1>{{ heading }}</h1>
                <RichText :text="text" :full="false" class="blk-muted lead" />
                <div v-if="buttonLabel || button2Label" class="blk-btns">
                    <a v-if="buttonLabel" class="blk-btn" :href="buttonUrl || '#'">{{ buttonLabel }}</a>
                    <a v-if="button2Label" class="blk-btn outline" :href="button2Url || '#'">{{ button2Label }}</a>
                </div>
            </div>
            <div v-if="layout === 'split'" class="art" :class="{ rounded }">
                <div v-if="rounded" class="frame">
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
h1 { color: var(--site-heading); font-family: var(--site-heading-font); font-size: var(--site-h1-size, clamp(40px, 6vw, 64px)); text-transform: var(--site-heading-case, none); font-weight: var(--site-heading-weight, 800); letter-spacing: var(--site-heading-tracking, -.035em); line-height: 1.02; margin: 0; max-width: 16em; }
:deep(.lead) { font-size: 19px; max-width: 36em; }
.split { align-items: center; display: grid; gap: 56px; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); }
.art img { display: block; height: auto; max-height: 520px; object-fit: contain; width: 100%; }
/* Rounded photo: fills a tall frame, with a badge (bottom left) and a tag (top right) floating over its edges */
.rounded { justify-self: center; max-width: 440px; padding: 0 12px 0 20px; width: 100%; }
.frame { aspect-ratio: 4 / 5; position: relative; }
.frame > img, .frame-empty { border-radius: min(32px, calc(var(--site-card-radius) * 4)); display: block; height: 100%; max-height: none; object-fit: cover; width: 100%; }
.frame-empty { align-items: center; background: linear-gradient(150deg, color-mix(in srgb, var(--site-accent) 45%, var(--site-bg)), color-mix(in srgb, var(--site-primary) 30%, var(--site-bg))); color: var(--site-heading); display: flex; justify-content: center; }
.badge, .tag { margin: 0; position: absolute; }
.badge { background: #fff; border-radius: 18px; bottom: 28px; box-shadow: 0 2px 6px rgb(0 0 0 / 6%), 0 14px 36px rgb(0 0 0 / 12%); display: flex; flex-direction: column; gap: 2px; left: -20px; max-width: 75%; padding: 14px 20px; }
.badge b { color: #1D2230; color: var(--site-dark); font-family: var(--site-heading-font); font-size: 24px; font-weight: var(--site-heading-weight, 800); line-height: 1.15; }
.badge span { color: #464D5F; font-size: 14px; line-height: 1.4; }
.tag { background: var(--site-dark); border-radius: 999px; color: var(--site-on-dark); font-size: 14px; font-weight: 700; padding: 8px 16px; right: -12px; top: 24px; }
.art-empty { align-items: center; aspect-ratio: 4 / 3; background: var(--site-surface); border-radius: var(--site-card-radius); color: var(--site-muted); display: flex; justify-content: center; }
.l-centred .words { align-items: center; margin: 0 auto; text-align: center; }
.l-centred h1, .l-centred :deep(.lead) { margin-left: auto; margin-right: auto; }
.l-banner { background: var(--site-primary); color: var(--site-primary-text); text-align: center; }
.l-banner .words, .l-photo .words { align-items: center; }
.l-banner h1, .l-banner :deep(.lead), .l-banner .blk-eyebrow { color: var(--site-primary-text); margin-left: auto; margin-right: auto; }
.l-banner .blk-btn, .l-photo .blk-btn { background: var(--site-primary-text); color: var(--site-primary); }
.l-banner .blk-btn.outline { background: transparent; color: var(--site-primary-text); }
/* Light buttons on the coloured band or a photo go dark on hover; outline ones darken a little */
.l-banner .blk-btn:not(.outline):hover, .l-photo:not(.ov-light) .blk-btn:not(.outline):hover { background: var(--site-dark); box-shadow: var(--btn-hover-shadow, 0 0 #0000); color: var(--site-on-dark); }
.l-banner .blk-btn.outline:hover { background-color: rgb(0 0 0 / 12%); }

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
.l-photo .blk-btn { background: #fff; color: var(--site-primary-on-white, var(--site-primary)); }
.l-photo .blk-btn.outline { background: transparent; box-shadow: inset 0 0 0 2px #fff; color: #fff; }
/* A light overlay: dark words and a dark button */
.ov-light.l-photo h1, .ov-light.l-photo :deep(.lead) { color: var(--site-heading); }
.ov-light.l-photo .blk-eyebrow { color: var(--site-text); }
.ov-light.l-photo .blk-btn { background: var(--site-dark); color: var(--site-on-dark); }
.ov-light.l-photo .blk-btn.outline { background: transparent; box-shadow: inset 0 0 0 2px var(--site-dark); color: var(--site-dark); }
/* A gap around the photo */
.inset-small { margin: 16px; }
.inset-large { margin: 32px; }
.h-tall { min-height: min(78vh, 760px); }
.h-tall, .l-photo.h-screen { display: flex; flex-direction: column; justify-content: center; }
.h-normal.l-photo { min-height: 460px; display: flex; flex-direction: column; justify-content: center; }

/* Bottom edge: a V or a slant cut out of the section */
.shape-point { clip-path: polygon(0 0, 100% 0, 100% calc(100% - var(--cut)), 50% 100%, 0 calc(100% - var(--cut))); padding-bottom: calc(var(--blk-pad, 72px) + 16px + var(--cut)); }
.shape-slant { clip-path: polygon(0 0, 100% 0, 100% calc(100% - var(--cut)), 0 100%); padding-bottom: calc(var(--blk-pad, 72px) + 16px + var(--cut)); }
.hero { --cut: clamp(28px, 5vw, 72px); }
@media (max-width: 800px) {
    .split { gap: 32px; grid-template-columns: minmax(0, 1fr); }
    .rounded { max-width: 380px; padding: 0 8px 0 12px; }
    .badge { bottom: 18px; left: -12px; padding: 12px 16px; }
    .badge b { font-size: 20px; }
    .tag { right: -8px; top: 16px; }
    .h-normal.l-photo { min-height: 380px; }
    .inset-small { margin: 8px; }
    .inset-large { margin: 14px; }
}
</style>
