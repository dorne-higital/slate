<script setup lang="ts">
// Options people switch between (ride groups, classes, menus): a row of tabs, then the chosen one's picture,
// key facts, label, words and button. Works without scripts too: every panel is in the page, only one shown.
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, tabStyle?: string, imageSide?: string, longText?: string, items?: { label?: string, title?: string, badge?: string, facts?: string, text?: string, buttonLabel?: string, buttonUrl?: string, imageUrl?: string, imageAlt?: string }[] }>()
const tabs = computed(() => (props.items ?? []).filter(t => t.label || t.title))
const style = computed(() => choice('tabs', 'tabStyle', props.tabStyle))
const side = computed(() => choice('tabs', 'imageSide', props.imageSide))
const active = ref(0)
// Read more: long words are cut to a few lines and the whole text opens in a pop-up
const clamp = computed(() => choice('tabs', 'longText', props.longText) === 'more')
const words = ref<HTMLElement[]>([])
const long = ref<boolean[]>([])
const dialog = ref<HTMLDialogElement | null>(null)
const open = ref(-1)
const shown = computed(() => tabs.value[open.value])
function measure() {
    long.value = words.value.map(el => !!el && el.scrollHeight > el.clientHeight + 2)
}
function readMore(i: number) {
    open.value = i
    nextTick(() => dialog.value?.showModal())
}
onMounted(() => {
    if (!clamp.value) return
    measure()
    window.addEventListener('resize', measure, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('resize', measure))
// Hidden panels have no height until shown, so measure the chosen one again
watch(active, () => clamp.value && nextTick(measure))
const uid = useId()
const facts = (raw?: string) => (raw ?? '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(([v]) => v).map(([value, label]) => ({ value, label: label ?? '' }))
const bar = ref<HTMLElement | null>(null)
// Arrow keys move between tabs, as screen reader users expect
function key(e: KeyboardEvent) {
    const n = tabs.value.length
    const next = e.key === 'ArrowRight' ? (active.value + 1) % n : e.key === 'ArrowLeft' ? (active.value - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
    if (next < 0) return
    e.preventDefault()
    active.value = next
    nextTick(() => (bar.value?.querySelectorAll('button')[next] as HTMLButtonElement | undefined)?.focus())
}
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" :intro="intro" />
            <div v-if="tabs.length" ref="bar" class="bar" :class="`t-${style}`" role="tablist" @keydown="key">
                <button v-for="(t, i) in tabs" :id="`${uid}-t${i}`" :key="i" type="button" role="tab" :aria-selected="active === i" :aria-controls="`${uid}-p${i}`" :tabindex="active === i ? 0 : -1" :class="{ on: active === i }" @click="active = i">{{ t.label || t.title }}</button>
            </div>
            <div v-for="(t, i) in tabs" v-show="active === i" :id="`${uid}-p${i}`" :key="i" class="tab-panel" :class="[`img-${side}`, { 'no-pic': !t.imageUrl }]" role="tabpanel" :aria-labelledby="`${uid}-t${i}`">
                <img v-if="t.imageUrl" :src="t.imageUrl" :alt="t.imageAlt || ''" class="pic" loading="lazy">
                <div class="words">
                    <h3 class="title">{{ t.title || t.label }}</h3>
                    <ul v-if="facts(t.facts).length" class="facts">
                        <li v-for="(f, j) in facts(t.facts)" :key="j"><b>{{ f.value }}</b><span v-if="f.label">{{ f.label }}</span></li>
                    </ul>
                    <span v-if="t.badge" class="badge">{{ t.badge }}</span>
                    <div v-if="clamp" :ref="el => { if (el) words[i] = el as HTMLElement }" class="clamped" :class="{ cut: long[i] }"><RichText :text="t.text" /></div>
                    <RichText v-else :text="t.text" />
                    <button v-if="clamp && long[i]" type="button" class="read-more" aria-haspopup="dialog" @click="readMore(i)">Read more<span class="visually-hidden"> about {{ t.title || t.label }}</span></button>
                    <a v-if="t.buttonLabel" class="blk-btn" :href="t.buttonUrl || '#'">{{ t.buttonLabel }}</a>
                </div>
            </div>
        </div>
        <dialog v-if="clamp" ref="dialog" class="more-dialog" :aria-labelledby="`${uid}-dh`" @close="open = -1" @click.self="dialog?.close()">
            <div v-if="shown" class="more-box">
                <button type="button" class="more-close" aria-label="Close" @click="dialog?.close()">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
                <h3 :id="`${uid}-dh`" class="title">{{ shown.title || shown.label }}</h3>
                <RichText :text="shown.text" />
                <a v-if="shown.buttonLabel" class="blk-btn" :href="shown.buttonUrl || '#'">{{ shown.buttonLabel }}</a>
            </div>
        </dialog>
    </section>
</template>

<style scoped>
.blk-inner { display: flex; flex-direction: column; gap: 32px; }
.bar { display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; }
.bar::-webkit-scrollbar { display: none; }
.bar button { background: none; border: 0; color: inherit; cursor: pointer; flex: 1 0 auto; font: inherit; padding: 10px 22px; white-space: nowrap; }
.bar button:focus-visible { outline: 2px solid var(--site-primary); outline-offset: -2px; }
/* Pills in a rounded bar */
.t-pills { background: var(--site-bg); border-radius: 999px; box-shadow: 0 1px 2px rgb(0 0 0 / 6%), 0 6px 20px rgb(0 0 0 / 6%); padding: 5px; }
.t-pills button { border-radius: 999px; opacity: .7; }
.t-pills button.on { background: var(--site-primary); color: var(--site-primary-text); opacity: 1; }
/* Words with a line under the chosen one */
.t-lines { border-bottom: 1px solid color-mix(in srgb, currentcolor 15%, transparent); }
.t-lines button { border-bottom: 3px solid transparent; margin-bottom: -1px; opacity: .7; }
.t-lines button.on { border-color: var(--site-primary); font-weight: 600; opacity: 1; }

.tab-panel { align-items: start; display: grid; gap: 48px; grid-template-columns: 1fr 1fr; }
.tab-panel.img-right .pic { order: 2; }
.tab-panel.no-pic { grid-template-columns: 1fr; max-width: 760px; }
.pic { aspect-ratio: 4 / 3; border-radius: var(--site-card-radius); height: auto; object-fit: cover; width: 100%; }
.words { display: flex; flex-direction: column; gap: 16px; }
.title { color: var(--site-heading); font-family: var(--site-heading-font); font-size: clamp(24px, 3vw, 32px); margin: 0; text-transform: var(--site-heading-case, none); }
.facts { display: flex; flex-wrap: wrap; gap: 10px; list-style: none; margin: 0; padding: 0; }
.facts li { align-items: center; border: 1px solid color-mix(in srgb, currentcolor 14%, transparent); border-radius: var(--site-card-radius); display: flex; flex-direction: column; min-width: 80px; padding: 10px 16px; }
.facts b { color: var(--site-primary-ink, var(--site-primary)); font-family: var(--site-heading-font); font-size: 28px; line-height: 1.2; }
.facts span { font-size: 12px; letter-spacing: .08em; text-transform: uppercase; }
.badge { align-self: flex-start; background: var(--site-tint-1, color-mix(in srgb, var(--site-primary) 18%, var(--site-bg))); border-radius: 6px; color: var(--site-tint-1-heading, var(--site-heading)); font-size: 13px; letter-spacing: .06em; padding: 3px 8px; text-transform: uppercase; }
.words .blk-btn { align-self: flex-start; }
/* Read more: about eight lines, fading out at the bottom */
.clamped { font-size: 17px; line-height: 1.65; max-height: 7lh; overflow: hidden; }
.clamped.cut { mask-image: linear-gradient(to bottom, #000 70%, transparent); }
.read-more { align-self: flex-start; background: none; border: 0; color: var(--site-primary-ink, var(--site-primary)); cursor: pointer; font: inherit; font-weight: 600; padding: 0; text-decoration: underline; text-underline-offset: 3px; }
.read-more:focus-visible, .more-close:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 3px; }
.more-dialog { background: var(--site-bg); border: 0; border-radius: var(--site-card-radius, 18px); box-shadow: 0 30px 80px rgb(0 0 0 / 30%); color: var(--site-text); max-height: min(85vh, 900px); max-width: min(680px, calc(100vw - 32px)); padding: 0; width: 100%; }
.more-dialog::backdrop { background: rgb(10 12 20 / 55%); }
.more-box { display: flex; flex-direction: column; gap: 16px; padding: 40px; position: relative; }
.more-box .blk-btn { align-self: flex-start; }
.more-box .title { padding-right: 40px; }
.more-close { align-items: center; background: none; border: 0; border-radius: 50%; color: var(--site-heading); cursor: pointer; display: flex; height: 40px; justify-content: center; position: absolute; right: 16px; top: 16px; width: 40px; }
.more-close:hover { background: color-mix(in srgb, currentcolor 10%, transparent); }
@media (max-width: 760px) {
    .tab-panel { gap: 24px; grid-template-columns: 1fr; }
    .tab-panel.img-right .pic { order: 0; }
    .t-pills { border-radius: 22px; }
    .bar button { flex: 0 0 auto; padding: 9px 16px; }
    .more-box { padding: 28px 22px; }
}
</style>
