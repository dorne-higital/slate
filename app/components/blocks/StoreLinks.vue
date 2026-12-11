<script setup lang="ts">
// App Store and Google Play badges plus one other link, with the links set on the block itself
// (unlike ShowcaseButtons, which uses the site's one pair from Settings). Used by the app blocks.
const props = defineProps<{ appStore?: string, googlePlay?: string, linkLabel?: string, linkUrl?: string, linkStyle?: 'text' | 'button', onLight?: boolean }>()
const preview = inject<boolean>('blockPreview', false)

const apple = computed(() => safeUrl(props.appStore ?? ''))
const google = computed(() => safeUrl(props.googlePlay ?? ''))
const other = computed(() => (props.linkLabel ? safeUrl(props.linkUrl ?? '') || (preview ? '#' : '') : ''))
const external = (url: string) => /^https?:\/\//i.test(url)
const empty = computed(() => !apple.value && !google.value && !other.value)
</script>

<template>
    <div v-if="!empty || preview" class="sl" :class="{ light: onLight }">
        <a v-if="apple" class="badge" :href="preview ? undefined : apple">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3" /><path d="M11 18h2" /></svg>
            <span><small>Download on the</small>App Store</span>
        </a>
        <a v-if="google" class="badge" :href="preview ? undefined : google">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M5 3l14 9-14 9z" /></svg>
            <span><small>Get it on</small>Google Play</span>
        </a>
        <a
            v-if="other" :class="linkStyle === 'button' ? 'blk-btn outline' : 'text'" :href="preview ? undefined : other"
            :target="external(other) ? '_blank' : undefined" :rel="external(other) ? 'noopener' : undefined"
        >{{ linkLabel }}<template v-if="linkStyle !== 'button'"> →</template><span v-if="external(other)" class="visually-hidden"> (opens in a new tab)</span></a>
        <p v-if="preview && empty" class="hint">Add an App Store or Google Play link, or another link, to show buttons here.</p>
    </div>
</template>

<style scoped>
.sl { align-items: center; display: flex; flex-wrap: wrap; gap: 12px 18px; }
.badge { align-items: center; background: #111; border-radius: 10px; color: #fff; display: inline-flex; gap: 10px; min-height: 52px; padding: 8px 18px; text-decoration: none; }
.badge span { display: flex; flex-direction: column; font-size: 18px; font-weight: 600; line-height: 1.1; text-align: left; }
.badge small { font-size: 11px; font-weight: 400; }
.badge:hover { filter: brightness(1.25); }
.sec.bg-dark .sl:not(.light) .badge, .sec.bg-primary .sl:not(.light) .badge, .sec.bg-accent .sl:not(.light) .badge { background: #fff; color: #111; }
.text { color: inherit; font-weight: 600; text-underline-offset: 4px; }
.text:hover { text-decoration-thickness: 2px; }
.hint { background: #fff7e6; border-radius: 8px; color: #7a4b05; font-size: 13px; margin: 0; max-width: 34em; padding: 8px 12px; }
</style>
