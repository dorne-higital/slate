<script setup lang="ts">
const props = defineProps<{
    eyebrow?: string, heading?: string, intro?: string, columns?: string, shape?: string, labels?: string, align?: string
    items?: { imageUrl?: string, imageAlt?: string, title?: string, text?: string, url?: string }[]
}>()
const preview = inject<boolean>('blockPreview', false)
const cards = computed(() => (props.items ?? []).filter(i => i.imageUrl || i.title))
const cols = computed(() => Number(choice('pictureLinks', 'columns', props.columns)))
const shape = computed(() => choice('pictureLinks', 'shape', props.shape))
const labels = computed(() => choice('pictureLinks', 'labels', props.labels))
const align = computed(() => choice('pictureLinks', 'align', props.align))
// In the editor the cards don't navigate away; on the site each one is a link (or a plain card with no address)
const href = (url?: string) => (preview || !url ? undefined : safeUrl(url) || undefined)
const external = (url?: string) => !!url && /^https?:\/\//i.test(url)
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" />
            <RichText v-if="intro" :text="intro" :full="false" class="blk-muted intro" />
            <ul v-if="cards.length" class="grid" :class="[`sh-${shape}`, `lb-${labels}`, `al-${align}`]" :style="{ '--cols': cols }">
                <li v-for="(c, i) in cards" :key="i">
                    <component
                        :is="href(c.url) ? 'a' : 'div'" class="card" :href="href(c.url)"
                        :target="href(c.url) && external(c.url) ? '_blank' : undefined" :rel="href(c.url) && external(c.url) ? 'noopener' : undefined"
                    >
                        <span class="pic">
                            <img v-if="c.imageUrl" :src="c.imageUrl" :alt="c.imageAlt || ''" loading="lazy">
                            <span v-if="labels !== 'below' && c.title" class="label">
                                <span class="name">{{ c.title }}</span>
                                <span v-if="c.text" class="line">{{ c.text }}</span>
                            </span>
                        </span>
                        <span v-if="labels === 'below' && c.title" class="label">
                            <span class="name">{{ c.title }}</span>
                            <span v-if="c.text" class="line">{{ c.text }}</span>
                        </span>
                    </component>
                </li>
            </ul>
            <p v-else-if="preview" class="empty">Add pictures in the panel on the right.</p>
        </div>
    </section>
</template>

<style scoped>
.intro { margin: -8px 0 28px; max-width: 680px; }
.grid { display: grid; gap: 16px; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); list-style: none; margin: 0; padding: 0; }
.card { color: inherit; display: flex; flex-direction: column; gap: 12px; height: 100%; text-decoration: none; }
.pic { background: var(--site-surface); border-radius: var(--site-card-radius); display: block; overflow: hidden; position: relative; }
.pic img { aspect-ratio: 3 / 2; display: block; height: auto; object-fit: cover; transition: transform .5s ease; width: 100%; }
.sh-square .pic img { aspect-ratio: 1; }
.sh-tall .pic img { aspect-ratio: 4 / 5; }
.sh-banner .pic img { aspect-ratio: 2 / 1; }
a.card:hover .pic img { transform: scale(1.04); }
a.card:focus-visible { outline: 3px solid var(--site-accent); outline-offset: 3px; }

.label { display: flex; flex-direction: column; gap: 4px; }
.name { font-family: var(--site-heading-font); font-size: clamp(20px, 2.2cqi, 26px); font-weight: var(--site-heading-weight, 400); line-height: 1.2; }
.line { font-size: 15px; line-height: 1.45; opacity: .88; }

/* A see-through strip along the bottom of the photo */
.lb-band .label { background: rgb(20 20 22 / 42%); bottom: 0; color: #fff; left: 0; padding: 14px 20px; position: absolute; right: 0; transition: background .3s; }
.lb-band a.card:hover .label { background: rgb(20 20 22 / 58%); }
/* Darkened photo with the name in the middle */
.lb-centre .pic::after { background: rgb(0 0 0 / 32%); content: ''; inset: 0; position: absolute; transition: background .3s; }
.lb-centre a.card:hover .pic::after { background: rgb(0 0 0 / 46%); }
.lb-centre .label { color: #fff; inset: 0; justify-content: center; padding: 20px; position: absolute; text-shadow: 0 1px 14px rgb(0 0 0 / 35%); z-index: 1; }
/* Under the photo */
.lb-below .label { color: var(--site-heading); }
.lb-below .line { color: var(--site-muted); }
.lb-below a.card:hover .name { text-decoration: underline; text-decoration-color: var(--site-accent); text-underline-offset: 5px; }

.al-right .label { align-items: flex-end; text-align: right; }
.al-centre .label { align-items: center; text-align: center; }
.al-left .label { align-items: flex-start; text-align: left; }

.empty { background: var(--site-surface); border-radius: 8px; color: var(--site-muted); padding: 40px; text-align: center; }
@container site (max-width: 800px) { .grid { grid-template-columns: repeat(min(var(--cols), 2), minmax(0, 1fr)); } }
@container site (max-width: 560px) { .grid { grid-template-columns: 1fr; } }
</style>
