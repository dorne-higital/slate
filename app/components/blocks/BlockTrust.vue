<script setup lang="ts">
// "Trusted by": a badge for each review site or trade scheme, linking to the business's own profile
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, style?: string, align?: string, items?: { service?: string, name?: string, url?: string, note?: string }[] }>()
const look = computed(() => choice('trust', 'style', props.style))
const centre = computed(() => choice('trust', 'align', props.align) === 'centre')
const badges = computed(() => (props.items ?? []).map((it) => {
    const s = findTrustService(it.service)
    return { ...s, name: s.key === 'other' ? it.name?.trim() || 'Member' : s.name, url: it.url?.trim() ?? '', note: it.note?.trim() ?? '' }
}))
</script>

<template>
    <section class="blk" :class="[`tr-${look}`, { centre }]">
        <div class="blk-inner">
            <div v-if="eyebrow || heading || intro" class="words">
                <BlockHeading :eyebrow="eyebrow" :heading="heading" :centre="centre" />
                <RichText :text="intro" :full="false" class="blk-muted" />
            </div>
            <ul class="badges">
                <li v-for="(b, i) in badges" :key="i">
                    <component :is="b.url ? 'a' : 'div'" :href="b.url || undefined" class="badge" :target="b.url ? '_blank' : undefined" :rel="b.url ? 'noopener' : undefined">
                        <span class="mark" aria-hidden="true">{{ b.mark }}</span>
                        <span class="txt">
                            <b>{{ b.name }}</b>
                            <span v-if="b.note && look !== 'strip'" class="note">{{ b.note }}</span>
                            <span v-if="b.url && look === 'cards'" class="go">{{ b.action }} <span aria-hidden="true">→</span><span class="visually-hidden"> on {{ b.name }} (opens in a new tab)</span></span>
                        </span>
                    </component>
                </li>
            </ul>
        </div>
    </section>
</template>

<style scoped>
.words { display: flex; flex-direction: column; gap: 16px; }
.centre .words { align-items: center; text-align: center; }
.centre .words :deep(.blk-muted) { margin-left: auto; margin-right: auto; }
.badges { display: flex; flex-wrap: wrap; gap: 16px; list-style: none; margin: 0; padding: 0; }
.centre .badges { justify-content: center; }
.badge { align-items: center; color: var(--site-heading); display: flex; gap: 14px; height: 100%; text-decoration: none; }
.mark { align-items: center; background: var(--site-primary); border-radius: 12px; color: var(--site-primary-text); display: inline-flex; flex: none; font-size: 15px; font-weight: 800; height: 48px; justify-content: center; letter-spacing: -.02em; width: 48px; }
.txt { display: flex; flex-direction: column; gap: 2px; }
.txt b { font-size: 17px; line-height: 1.25; }
.note { color: var(--site-muted); font-size: 14px; }
.go { color: var(--site-primary); font-size: 14px; font-weight: 700; margin-top: 4px; }
a.badge:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 3px; }

/* Cards with a note: a grid of cards */
.tr-cards .badges { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(250px, 100%), 1fr)); }
.tr-cards .badge { align-items: flex-start; background: var(--site-surface); border-radius: var(--site-card-radius); box-sizing: border-box; padding: 20px; transition: transform .2s; }
.tr-cards a.badge:hover { transform: translateY(-2px); }

/* Badges in a row: outlined pills */
.tr-badges .badge { border: 1.5px solid color-mix(in srgb, var(--site-text) 18%, transparent); border-radius: 999px; padding: 8px 20px 8px 8px; }
.tr-badges .mark { border-radius: 999px; font-size: 13px; height: 40px; width: 40px; }
.tr-badges a.badge:hover { border-color: var(--site-heading); }

/* A slim strip: small marks and names, no notes */
.tr-strip .badges { gap: 12px 32px; }
.tr-strip .mark { border-radius: 8px; font-size: 11px; height: 30px; width: 30px; }
.tr-strip .txt b { font-size: 15px; }
.tr-strip a.badge:hover b { text-decoration: underline; text-underline-offset: 3px; }

@media (prefers-reduced-motion: reduce) { .tr-cards .badge { transition: none; } .tr-cards a.badge:hover { transform: none; } }
</style>
