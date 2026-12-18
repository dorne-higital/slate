<script setup lang="ts">
// Every review at once, as a wall of cards in columns, with a filter button for each group
type Review = { quote?: string, name?: string, role?: string, photo?: string, group?: string, linkLabel?: string, linkUrl?: string, tint?: string }
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, columns?: string, cards?: string, filters?: string, note?: string, buttonLabel?: string, buttonUrl?: string, items?: Review[] }>()
const list = computed(() => (props.items ?? []).filter(r => r.quote || r.name))
const groups = computed(() => reviewGroups(list.value))
const showFilters = computed(() => choice('reviewWall', 'filters', props.filters) === 'show' && groups.value.length > 1)
const tinted = computed(() => choice('reviewWall', 'cards', props.cards) === 'tints')
const picked = ref('')
const groupKey = (r: Review) => (r.group ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
const shown = computed(() => list.value.map((r, i) => ({ r, i })).filter(({ r }) => !picked.value || groupKey(r) === picked.value))
const initials = (name?: string) => (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase()
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <div class="top">
                <BlockHeading :eyebrow="eyebrow" :heading="heading" :intro="intro" />
                <div v-if="showFilters" class="filters" role="group" aria-label="Show reviews from">
                    <button type="button" class="chip" :class="{ on: !picked }" :aria-pressed="!picked" @click="picked = ''">All <span class="n">{{ list.length }}</span></button>
                    <button v-for="g in groups" :key="g.key" type="button" class="chip" :class="{ on: picked === g.key }" :aria-pressed="picked === g.key" @click="picked = g.key">{{ g.label }} <span class="n">{{ g.count }}</span></button>
                </div>
            </div>
            <div class="wall" :class="`cols-${choice('reviewWall', 'columns', columns)}`">
                <figure v-for="{ r, i } in shown" :key="i" class="card" :class="[tinted ? tintClass(i, r.tint) : 'soft', `tilt-${i % 4}`]">
                    <span class="qm" aria-hidden="true">“</span>
                    <blockquote>
                        <p v-for="(p, j) in paragraphs(r.quote)" :key="j"><MarkText :text="p" /></p>
                    </blockquote>
                    <figcaption class="who">
                        <img v-if="r.photo" :src="r.photo" alt="" class="photo">
                        <span v-else-if="r.name" class="photo initials" aria-hidden="true">{{ initials(r.name) }}</span>
                        <span class="by"><b>{{ r.name }}</b><span v-if="r.role" class="role">{{ r.role }}</span></span>
                    </figcaption>
                    <a v-if="r.linkLabel && safeUrl(r.linkUrl ?? '')" class="more" :href="safeUrl(r.linkUrl ?? '')">{{ r.linkLabel }}</a>
                </figure>
            </div>
            <div v-if="note || buttonLabel" class="foot">
                <p v-if="note">{{ note }}</p>
                <a v-if="buttonLabel" class="blk-btn" :href="safeUrl(buttonUrl ?? '') || '#'">{{ buttonLabel }}</a>
            </div>
        </div>
    </section>
</template>

<style scoped>
.top { align-items: flex-end; display: flex; flex-wrap: wrap; gap: 20px 32px; justify-content: space-between; margin-bottom: 32px; }
.top :deep(.blk-head) { margin: 0; }
.filters { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { align-items: center; background: transparent; border: 1.5px solid var(--site-heading); border-radius: 999px; color: var(--site-heading); cursor: pointer; display: inline-flex; font: inherit; font-size: 15px; font-weight: 600; gap: 6px; min-height: 44px; padding: 0 16px; }
.chip.on { background: var(--site-heading); color: var(--site-bg); }
.chip:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 3px; }
.n { font-family: var(--site-label-font, inherit); font-size: 13px; font-weight: 400; opacity: .75; }
/* Columns, so short and long reviews pack together */
.wall { column-gap: 24px; columns: 3; padding: 6px 4px; }
.wall.cols-2 { columns: 2; }
.card { border: var(--site-card-border, 0); border-radius: calc(var(--site-card-radius) + 10px); box-shadow: var(--site-card-ring, none); break-inside: avoid; display: flex; flex-direction: column; gap: 16px; margin: 0 0 24px; padding: 28px; transform: rotate(calc(var(--site-tilt, 0) * var(--tilt, 0deg))); }
.card.soft { background: var(--site-surface); color: var(--site-heading); }
.tilt-0 { --tilt: -1deg; }
.tilt-1 { --tilt: .8deg; }
.tilt-2 { --tilt: 0deg; }
.tilt-3 { --tilt: -.6deg; }
.qm { font-family: var(--site-heading-font); font-size: 56px; font-weight: 800; height: 30px; line-height: 1; }
blockquote { margin: 0; }
blockquote p { color: inherit; font-family: var(--site-heading-font); font-size: 19px; font-weight: 600; letter-spacing: -.01em; line-height: 1.4; margin: 0 0 10px; max-width: none; }
.who { align-items: center; display: flex; gap: 12px; }
.photo { border-radius: 50%; flex: none; height: 44px; object-fit: cover; width: 44px; }
.initials { align-items: center; background: var(--site-bg); border: 1.5px solid currentcolor; display: flex; font-family: var(--site-heading-font); font-size: 15px; font-weight: 800; justify-content: center; }
.by { display: flex; flex-direction: column; font-size: 15px; min-width: 0; }
.role { font-size: 14px; opacity: .8; }
.more { align-self: flex-start; color: inherit; font-size: 15px; font-weight: 600; text-underline-offset: 3px; }
.more::after { content: ' →'; }
.foot { align-items: center; border-top: 2px solid var(--site-heading); display: flex; flex-wrap: wrap; gap: 16px 24px; justify-content: space-between; margin-top: 16px; padding-top: 24px; }
.foot p { margin: 0; }
@container site (max-width: 900px) { .wall, .wall.cols-2 { columns: 2; } }
@container site (max-width: 600px) { .wall, .wall.cols-2 { columns: 1; } .card { --tilt: 0deg; padding: 22px; } }
</style>
