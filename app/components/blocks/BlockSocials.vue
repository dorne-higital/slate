<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, style?: string, colours?: string, align?: string }>()
const socials = inject<Ref<SiteSocials>>('siteSocials', ref({}))
const preview = inject<boolean>('blockPreview', false)
const style = computed(() => choice('socials', 'style', props.style))
const brand = computed(() => choice('socials', 'colours', props.colours) === 'brand')
const align = computed(() => choice('socials', 'align', props.align))
// The links saved in Settings › Social links, in the usual order
const links = computed(() => SOCIAL_NETWORKS.filter(n => socials.value?.[n]).map((n) => {
    const info = SOCIAL_INFO[n]
    const handle = socialHandle(n, socials.value[n]!)
    return { key: n, url: socials.value[n]!, name: info.name, handle, colour: info.colour, action: `${info.verb} us on ${info.name}` }
}))
</script>

<template>
    <section class="blk">
        <div class="blk-inner" :class="`al-${align}`">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" :intro="intro" :centre="align === 'centre'" />
            <ul v-if="links.length" class="list" :class="[`st-${style}`, brand ? 'c-brand' : 'c-site']">
                <li v-for="l in links" :key="l.key">
                    <component
                        :is="preview ? 'span' : 'a'" class="item" :href="preview ? undefined : l.url" :target="preview ? undefined : '_blank'" rel="noopener me"
                        :aria-label="style === 'icons' ? `${l.name} (opens in a new tab)` : undefined" :title="style === 'icons' ? l.name : undefined"
                        :style="{ '--brand': l.colour }"
                    >
                        <span class="tile"><SocialGlyph solid :network="l.key" :size="style === 'buttons' ? 18 : style === 'icons' ? 28 : 26" :weight="style === 'buttons' ? 2 : 1.9" /></span>
                        <span v-if="style === 'cards'" class="words">
                            <b>{{ l.name }}</b>
                            <span class="handle">{{ l.handle || l.action }}</span>
                        </span>
                        <span v-else-if="style === 'buttons'">{{ l.name }}</span>
                        <span v-if="style === 'cards'" class="arrow" aria-hidden="true">→</span>
                    </component>
                </li>
            </ul>
            <p v-else-if="preview" class="empty">Add your social links in Settings › Social links and they’ll show here.</p>
        </div>
    </section>
</template>

<style scoped>
.list { display: flex; flex-wrap: wrap; gap: 14px; list-style: none; margin: 0; padding: 0; }
.al-centre .list { justify-content: center; }
.item { color: inherit; text-decoration: none; }
.tile { align-items: center; color: #fff; display: inline-flex; flex: none; justify-content: center; }
.c-brand .tile { background: var(--brand); }
.c-site .tile { background: var(--site-primary); color: var(--site-primary-text); }

/* Cards: icon, name and account name */
.st-cards li { flex: 1 1 240px; max-width: 340px; }
.st-cards .item { align-items: center; background: var(--site-surface); border-radius: var(--site-card-radius); display: flex; gap: 16px; height: 100%; padding: 16px 18px; text-align: left; transition: transform .2s, box-shadow .2s; box-shadow: var(--site-card-ring, none); }
.st-cards a.item:hover { box-shadow: var(--site-card-ring, 0 10px 28px rgb(0 0 0 / 10%)); filter: var(--site-hover-filter, none); transform: var(--site-hover-move, translateY(-2px)); }
.st-cards .tile { border-radius: calc(var(--site-card-radius) + 4px); height: 52px; width: 52px; }
.words { display: flex; flex: 1; flex-direction: column; gap: 2px; min-width: 0; }
.words b { color: var(--site-heading); font-size: 17px; }
.handle { color: var(--site-muted); font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.arrow { color: var(--site-muted); font-size: 18px; transition: transform .2s; }
.st-cards a.item:hover .arrow { transform: translateX(3px); }

/* Buttons */
.st-buttons .item { align-items: center; border-radius: var(--site-radius); display: inline-flex; font-weight: 700; gap: 10px; padding: 11px 20px 11px 14px; transition: filter .2s; }
.st-buttons .tile { background: none !important; color: inherit; }
.st-buttons.c-brand .item { background: var(--brand); color: #fff; }
.st-buttons.c-site .item { background: var(--site-primary); color: var(--site-primary-text); }
.st-buttons a.item:hover { filter: brightness(1.08); }

/* Big round icons */
.st-icons .tile { border-radius: 50%; height: 64px; transition: transform .2s; width: 64px; }
.st-icons a.item:hover .tile { transform: scale(1.08); }

a.item:focus-visible { outline: 3px solid var(--site-accent); outline-offset: 3px; }
.empty { background: var(--site-surface); border-radius: 8px; color: var(--site-muted); padding: 40px; text-align: center; }
</style>
