<script setup lang="ts">
const props = defineProps<{ layout?: string, eyebrow?: string, heading?: string, text?: string, buttonLabel?: string, buttonUrl?: string, button2Label?: string, button2Url?: string, imageUrl?: string, imageAlt?: string, shade?: string, overlay?: string, overlayStyle?: string, height?: string, shape?: string }>()
const layout = computed(() => choice('hero', 'layout', props.layout))
const photo = computed(() => layout.value === 'photo')
const height = computed(() => choice('hero', 'height', props.height))
// The bottom edge cut into a point or a slant: coloured bands and photos only
const shape = computed(() => (layout.value === 'banner' || photo.value ? choice('hero', 'shape', props.shape) : ''))
// The overlay over the photo: how strong, what colour, and where it sits
const SHADE = { none: 0, light: 0.25, medium: 0.45, dark: 0.62, heavy: 0.8 } as const
const COLOUR = { black: '#000', dark: 'var(--site-dark)', primary: 'var(--site-primary)', accent: 'var(--site-accent)' } as const
const overlayVars = computed(() => ({
    '--shade': SHADE[choice('hero', 'shade', props.shade) as keyof typeof SHADE] ?? 0.45,
    '--ov': COLOUR[choice('hero', 'overlay', props.overlay) as keyof typeof COLOUR] ?? '#000'
}))
const overlayStyle = computed(() => choice('hero', 'overlayStyle', props.overlayStyle))
</script>

<template>
    <section class="blk hero" :class="[`l-${layout}`, `h-${height}`, shape && `shape-${shape}`, photo && `ov-${overlayStyle}`, { 'h-screen': height === 'screen' }]" :style="photo ? overlayVars : undefined">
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
            <div v-if="layout === 'split'" class="art">
                <img v-if="imageUrl" :src="imageUrl" :alt="imageAlt || ''" fetchpriority="high">
                <div v-else class="art-empty" aria-hidden="true">Picture</div>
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
.art-empty { align-items: center; aspect-ratio: 4 / 3; background: var(--site-surface); border-radius: var(--site-card-radius); color: var(--site-muted); display: flex; justify-content: center; }
.l-centred .words { align-items: center; margin: 0 auto; text-align: center; }
.l-centred h1, .l-centred :deep(.lead) { margin-left: auto; margin-right: auto; }
.l-banner { background: var(--site-primary); color: var(--site-primary-text); text-align: center; }
.l-banner .words, .l-photo .words { align-items: center; }
.l-banner h1, .l-banner :deep(.lead), .l-banner .blk-eyebrow { color: var(--site-primary-text); margin-left: auto; margin-right: auto; }
.l-banner .blk-btn, .l-photo .blk-btn { background: var(--site-primary-text); color: var(--site-primary); }
.l-banner .blk-btn.outline { background: transparent; color: var(--site-primary-text); }

/* Words over a photo: the photo fills the section, darkened so white words read well */
.l-photo { background: var(--site-dark); color: #fff; overflow: hidden; text-align: center; }
.l-photo .bg { height: 100%; inset: 0; object-fit: cover; position: absolute; width: 100%; z-index: 0; }
/* The overlay: a colour at the chosen strength, all over or gathered where the words are */
.l-photo::before { background: var(--ov, #000); content: ''; inset: 0; opacity: var(--shade, .45); position: absolute; z-index: 1; }
.ov-middle::before { background: radial-gradient(ellipse 75% 70% at 50% 50%, var(--ov, #000) 35%, color-mix(in srgb, var(--ov, #000) 30%, transparent) 100%); opacity: min(1, calc(var(--shade, .45) * 1.35)); }
.ov-bottom::before { background: linear-gradient(to top, var(--ov, #000) 20%, color-mix(in srgb, var(--ov, #000) 15%, transparent) 95%); opacity: min(1, calc(var(--shade, .45) * 1.35)); }
.l-photo .blk-inner { position: relative; z-index: 2; }
.l-photo h1, .l-photo :deep(.lead), .l-photo .blk-eyebrow { color: #fff; margin-left: auto; margin-right: auto; }
.l-photo h1 { max-width: 20em; }
.l-photo .blk-btn { background: #fff; color: var(--site-primary-on-white, var(--site-primary)); }
.l-photo .blk-btn.outline { background: transparent; box-shadow: inset 0 0 0 2px #fff; color: #fff; }
.h-tall { min-height: min(78vh, 760px); }
.h-tall, .l-photo.h-screen { display: flex; flex-direction: column; justify-content: center; }
.h-normal.l-photo { min-height: 460px; display: flex; flex-direction: column; justify-content: center; }

/* Bottom edge: a V or a slant cut out of the section */
.shape-point { clip-path: polygon(0 0, 100% 0, 100% calc(100% - var(--cut)), 50% 100%, 0 calc(100% - var(--cut))); padding-bottom: calc(var(--blk-pad, 72px) + 16px + var(--cut)); }
.shape-slant { clip-path: polygon(0 0, 100% 0, 100% calc(100% - var(--cut)), 0 100%); padding-bottom: calc(var(--blk-pad, 72px) + 16px + var(--cut)); }
.hero { --cut: clamp(28px, 5vw, 72px); }
@media (max-width: 800px) {
    .split { gap: 32px; grid-template-columns: minmax(0, 1fr); }
    .h-normal.l-photo { min-height: 380px; }
}
</style>
