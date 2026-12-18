<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, layout?: string, note?: string, buttonLabel?: string, buttonUrl?: string, items?: { quote?: string, name?: string, role?: string, photo?: string, tint?: string }[] }>()
const layout = computed(() => choice('reviews', 'layout', props.layout))
const list = computed(() => props.items ?? [])
const at = ref(0)
const current = computed(() => list.value[Math.min(at.value, list.value.length - 1)])
const go = (d: number) => (at.value = (at.value + d + list.value.length) % list.value.length)
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" :centre="layout === 'slider'" />
            <div v-if="layout === 'slider' && current" class="slider" aria-roledescription="carousel" aria-label="Reviews">
                <figure class="slide" aria-live="polite">
                    <blockquote>
                        <p v-for="(p, j) in paragraphs(current.quote)" :key="j">“{{ p }}”</p>
                    </blockquote>
                    <figcaption class="by">– {{ current.name }}<template v-if="current.role">, {{ current.role }}</template></figcaption>
                </figure>
                <template v-if="list.length > 1">
                    <button type="button" class="arrow prev" aria-label="Previous review" @click="go(-1)">‹</button>
                    <button type="button" class="arrow next" aria-label="Next review" @click="go(1)">›</button>
                    <div class="dashes" role="group" aria-label="Choose a review">
                        <button v-for="(r, i) in list" :key="i" type="button" :class="{ on: i === at }" :aria-label="`Review ${i + 1} of ${list.length}`" :aria-pressed="i === at" @click="at = i" />
                    </div>
                </template>
            </div>
            <div v-else-if="layout === 'feature' && current" class="feature">
                <span class="mark" aria-hidden="true">“</span>
                <blockquote>
                    <p v-for="(p, j) in paragraphs(current.quote)" :key="j">{{ p }}</p>
                </blockquote>
                <figcaption class="who">
                    <img v-if="current.photo" :src="current.photo" alt="" class="photo">
                    <span><b>{{ current.name }}</b><span v-if="current.role" class="blk-muted">{{ current.role }}</span></span>
                </figcaption>
                <div v-if="list.length > 1" class="dots" role="group" aria-label="Choose a review">
                    <button v-for="(r, i) in list" :key="i" type="button" :class="{ on: i === at }" :aria-label="`Review ${i + 1} of ${list.length}`" :aria-pressed="i === at" @click="at = i" />
                </div>
            </div>
            <!-- Tinted cards, tilted in turn; a single review shows big, with optional words and a button beside it -->
            <div v-else-if="layout === 'cards'" class="tc" :class="{ solo: list.length === 1, 'with-note': list.length === 1 && (note || buttonLabel) }">
                <figure v-for="(item, i) in list" :key="i" class="tcard" :class="[tintClass(i, item.tint), `tilt-${i % 3}`]">
                    <span class="qm" aria-hidden="true">“</span>
                    <blockquote>
                        <p v-for="(p, j) in paragraphs(item.quote)" :key="j">{{ p }}</p>
                    </blockquote>
                    <figcaption class="who">
                        <img v-if="item.photo" :src="item.photo" alt="" class="photo">
                        <span><b>{{ item.name }}</b><span v-if="item.role" class="role">{{ item.role }}</span></span>
                    </figcaption>
                </figure>
                <div v-if="list.length === 1 && (note || buttonLabel)" class="tnote">
                    <RichText :text="note" />
                    <a v-if="buttonLabel" class="blk-btn" :href="buttonUrl || '#'">{{ buttonLabel }}</a>
                </div>
            </div>
            <div v-else class="grid" :class="{ stack: layout === 'stack' }">
                <figure v-for="(item, i) in list" :key="i" class="card">
                    <blockquote>
                        <p v-for="(p, j) in paragraphs(item.quote)" :key="j">“{{ p }}”</p>
                    </blockquote>
                    <figcaption class="who">
                        <img v-if="item.photo" :src="item.photo" alt="" class="photo">
                        <span><b>{{ item.name }}</b><span v-if="item.role" class="blk-muted">{{ item.role }}</span></span>
                    </figcaption>
                </figure>
            </div>
        </div>
    </section>
</template>

<style scoped>
.grid { display: grid; gap: 24px; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.grid.stack { grid-template-columns: minmax(0, 1fr); max-width: 820px; }
.card { background: var(--site-surface); border-radius: var(--site-card-radius); display: flex; flex-direction: column; gap: 16px; margin: 0; padding: 28px; }
blockquote { margin: 0; }
blockquote p { font-family: var(--site-heading-font); font-size: 20px; line-height: 1.45; margin: 0 0 10px; max-width: none; }
.who { align-items: center; display: flex; gap: 12px; }
.who > span { display: flex; flex-direction: column; font-size: 15px; }
.photo { border-radius: 50%; height: 48px; object-fit: cover; width: 48px; }
.feature { background: var(--site-surface); border-radius: calc(var(--site-card-radius) * 2); display: flex; flex-direction: column; gap: 20px; margin: 0 auto; max-width: 900px; padding: 48px; position: relative; }
.feature blockquote p { color: var(--site-heading); font-size: clamp(20px, 2.4cqi, 28px); font-weight: 600; }
.mark { color: var(--site-primary); font-family: Georgia, serif; font-size: 72px; height: 40px; line-height: 1; }
.dots { display: flex; gap: 8px; }
/* 24px to tap, 8px to see */
.dots { gap: 0; }
/* The heading colour: dark on light sections, light on dark and coloured ones */
.dots button { background: var(--site-heading) content-box; border: 0; border-radius: 999px; box-sizing: border-box; cursor: pointer; height: 24px; opacity: .3; padding: 8px; width: 24px; }
.dots button.on { opacity: 1; width: 40px; }
/* One at a time, centred, with arrows at the sides */
.slider { display: flex; flex-direction: column; gap: 28px; padding: 24px 56px 0; position: relative; }
.slide { margin: 0; text-align: center; }
.slide blockquote p { color: var(--site-heading); font-size: clamp(20px, 2.2cqi, 26px); font-weight: var(--site-heading-weight, 600); line-height: 1.4; margin: 0 auto 14px; max-width: 46em; }
.by { color: var(--site-text); font-size: 15px; }
.arrow { align-items: center; background: none; border: 0; color: var(--site-heading); cursor: pointer; display: flex; font-size: 34px; height: 48px; justify-content: center; line-height: 1; position: absolute; top: calc(50% - 40px); width: 44px; }
.arrow:hover { opacity: .6; }
.prev { left: 0; }
.next { right: 0; }
.dashes { display: flex; justify-content: center; }
.dashes button { background: currentcolor content-box; border: 0; box-sizing: border-box; cursor: pointer; height: 24px; opacity: .3; padding: 10px 3px; width: 26px; }
.dashes button.on { opacity: 1; }
/* Tinted cards */
.tc { align-items: start; display: grid; gap: 28px; grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr)); padding: 8px 4px; }
.tc.with-note { align-items: center; gap: 48px; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); }
.tcard { border: var(--site-card-border, 0); border-radius: calc(var(--site-card-radius) + 10px); box-shadow: var(--site-card-ring, none); display: flex; flex-direction: column; gap: 16px; margin: 0; padding: 28px; transform: rotate(calc(var(--site-tilt, 0) * var(--tilt, 0deg))); }
.tilt-0 { --tilt: -1.2deg; }
.tilt-1 { --tilt: 1deg; }
.tilt-2 { --tilt: -.6deg; }
.qm { font-family: var(--site-heading-font); font-size: 64px; font-weight: 800; height: 36px; line-height: 1; }
.tcard blockquote p { color: inherit; font-size: 19px; }
.solo .tcard { padding: clamp(28px, 4cqi, 48px); }
.solo .tcard blockquote p { font-size: clamp(21px, 2.4cqi, 28px); font-weight: 600; letter-spacing: -.01em; line-height: 1.35; }
.tcard .role { font-size: 14px; opacity: .8; }
.tnote { align-items: flex-start; display: flex; flex-direction: column; gap: 18px; }
@container site (max-width: 800px) { .tc.with-note { gap: 28px; grid-template-columns: minmax(0, 1fr); } }
@container site (max-width: 600px) { .tcard { --tilt: 0deg; padding: 22px; } }
@container site (max-width: 600px) { .feature { padding: 28px; } .slider { padding: 8px 36px 0; } .arrow { width: 32px; } }
</style>
