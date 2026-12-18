<script setup lang="ts">
// One review at a time: who and the details on one side, the best line big on a card, the whole review to open
type Review = { quote?: string, full?: string, name?: string, role?: string, photo?: string, details?: string, linkLabel?: string, linkUrl?: string, tint?: string }
const props = defineProps<{ eyebrow?: string, heading?: string, counter?: string, cards?: string, items?: Review[] }>()
const list = computed(() => (props.items ?? []).filter(r => r.quote || r.name))
const at = ref(0)
const open = ref(false)
const i = computed(() => Math.min(at.value, Math.max(list.value.length - 1, 0)))
const r = computed(() => list.value[i.value])
const go = (d: number) => {
    at.value = (i.value + d + list.value.length) % list.value.length
    open.value = false
}
const two = (n: number) => String(n).padStart(2, '0')
const tinted = computed(() => choice('reviewSpotlight', 'cards', props.cards) === 'tints')
const showCounter = computed(() => choice('reviewSpotlight', 'counter', props.counter) === 'show' && list.value.length > 1)
const link = computed(() => (r.value?.linkLabel ? safeUrl(r.value.linkUrl ?? '') : ''))
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" />
            <div v-if="r" class="spot" aria-roledescription="carousel" aria-label="Reviews">
                <div class="side">
                    <p v-if="showCounter" class="count" aria-hidden="true">{{ two(i + 1) }}<span> / {{ two(list.length) }}</span></p>
                    <div class="who" aria-live="polite">
                        <img v-if="r.photo" :src="r.photo" alt="" class="photo">
                        <span class="by"><b>{{ r.name }}</b><span v-if="r.role" class="role">{{ r.role }}</span></span>
                    </div>
                    <dl v-if="detailLines(r.details).length" class="facts">
                        <div v-for="(d, j) in detailLines(r.details)" :key="j">
                            <dt v-if="d.label">{{ d.label }}</dt>
                            <dd>{{ d.value }}</dd>
                        </div>
                    </dl>
                    <div v-if="list.length > 1" class="arrows">
                        <button type="button" class="arrow" aria-label="Previous review" @click="go(-1)">
                            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
                        </button>
                        <button type="button" class="arrow next" aria-label="Next review" @click="go(1)">
                            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
                        </button>
                    </div>
                    <a v-if="link" class="more" :href="link">{{ r.linkLabel }}</a>
                </div>
                <figure class="card" :class="tinted ? tintClass(i, r.tint) : 'soft'">
                    <blockquote>
                        <p class="best">“<MarkText :text="r.quote" />”</p>
                        <div v-if="open && r.full" id="review-full" class="full">
                            <p v-for="(p, j) in paragraphs(r.full)" :key="j">{{ p }}</p>
                        </div>
                    </blockquote>
                    <button v-if="r.full" type="button" class="toggle" :aria-expanded="open" aria-controls="review-full" @click="open = !open">{{ open ? 'Show less' : 'Read the whole thing' }}</button>
                </figure>
            </div>
        </div>
    </section>
</template>

<style scoped>
.spot { align-items: start; display: grid; gap: 48px; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); }
.side { display: flex; flex-direction: column; gap: 22px; }
.count { color: var(--site-primary-ink, var(--site-primary)); font-family: var(--site-heading-font); font-size: clamp(56px, 7cqi, 96px); font-weight: var(--site-heading-weight, 800); letter-spacing: -.04em; line-height: .9; margin: 0; }
.count span { color: var(--site-heading); font-size: .42em; }
.who { align-items: center; display: flex; gap: 14px; }
.photo { border-radius: 50%; flex: none; height: 56px; object-fit: cover; width: 56px; }
.by { display: flex; flex-direction: column; gap: 2px; }
.by b { color: var(--site-heading); font-family: var(--site-heading-font); font-size: 24px; letter-spacing: -.02em; line-height: 1.15; }
.role { color: var(--site-muted); font-size: 15px; }
.facts { border-bottom: 1px solid color-mix(in srgb, var(--site-heading) 25%, transparent); border-top: 1px solid color-mix(in srgb, var(--site-heading) 25%, transparent); display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; }
.facts > div { padding: 12px 0; }
.facts > div:nth-child(even) { border-left: 1px solid color-mix(in srgb, var(--site-heading) 25%, transparent); padding-left: 16px; }
.facts dt { font-family: var(--site-label-font, inherit); font-size: 12px; letter-spacing: .08em; opacity: .75; text-transform: uppercase; }
.facts dd { color: var(--site-heading); font-weight: 600; margin: 4px 0 0; }
.arrows { display: flex; gap: 10px; }
.arrow { align-items: center; background: transparent; border: 2px solid var(--site-heading); border-radius: 50%; color: var(--site-heading); cursor: pointer; display: flex; height: 52px; justify-content: center; width: 52px; }
.arrow.next { background: var(--btn-bg, var(--site-primary)); border-color: var(--btn-bg, var(--site-primary)); box-shadow: var(--btn-ring, none); color: var(--btn-text, var(--site-primary-text)); }
.arrow:focus-visible, .toggle:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 3px; }
.more { align-self: flex-start; color: var(--site-heading); font-weight: 600; text-underline-offset: 3px; }
.more::after { content: ' →'; }
.card { border: var(--site-card-border, 0); border-radius: calc(var(--site-card-radius) + 14px); box-shadow: var(--site-card-ring, none); margin: 0; padding: clamp(28px, 4cqi, 48px); transform: rotate(calc(var(--site-tilt, 0) * -.8deg)); }
.card.soft { background: var(--site-surface); color: var(--site-heading); }
blockquote { margin: 0; }
.card .best { color: inherit; font-family: var(--site-heading-font); font-size: clamp(24px, 3.2cqi, 40px); font-weight: var(--site-heading-weight, 700); letter-spacing: -.025em; line-height: 1.15; margin: 0; max-width: none; }
.full { border-top: 2px solid currentcolor; margin-top: 26px; padding-top: 22px; }
.full p { color: inherit; margin: 0 0 14px; max-width: none; }
.toggle { background: transparent; border: 2px solid currentcolor; border-radius: 999px; color: inherit; cursor: pointer; font: inherit; font-size: 15px; font-weight: 600; margin-top: 26px; min-height: 44px; padding: 0 18px; }
@container site (max-width: 800px) { .spot { gap: 28px; grid-template-columns: minmax(0, 1fr); } .card { transform: none; } }
</style>
