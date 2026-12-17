<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, style?: string, open?: string, items?: { question?: string, answer?: string }[] }>()
const rows = computed(() => choice('faq', 'style', props.style) === 'rows')
const oneAtATime = computed(() => choice('faq', 'open', props.open) === 'one')
const list = ref<HTMLElement | null>(null)
// Opening one question closes the others (when set to one at a time)
function toggled(e: Event) {
    const opened = e.target as HTMLDetailsElement
    if (!oneAtATime.value || !opened.open) return
    list.value?.querySelectorAll('details[open]').forEach((d) => { if (d !== opened) (d as HTMLDetailsElement).open = false })
}
</script>

<template>
    <section class="blk">
        <div class="blk-inner narrow">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" :intro="intro" />
            <div ref="list" class="list" :class="{ rows }">
                <details v-for="(item, i) in items" :key="i" @toggle="toggled">
                    <summary>{{ item.question }}<span v-if="rows" class="plus" aria-hidden="true" /></summary>
                    <RichText :text="item.answer" class="blk-muted" />
                </details>
            </div>
        </div>
    </section>
</template>

<style scoped>
.narrow { max-width: 820px; }
.list { border-top: 1px solid color-mix(in srgb, currentcolor 15%, transparent); }
details { border-bottom: 1px solid color-mix(in srgb, currentcolor 15%, transparent); }
/* The padding sits on the summary so the whole row is tappable */
summary { cursor: pointer; font-size: 18px; font-weight: 700; padding: 18px 0; }
details :deep(.rich-p), details :deep(.rich-list) { margin: -6px 0 18px; }

/* Rounded rows: each question on a light panel, with a + that turns into a − when open */
.rows { border-top: 0; display: flex; flex-direction: column; gap: 12px; }
.rows details { background: color-mix(in srgb, var(--site-dark) 4%, var(--site-bg)); border-bottom: 0; border-radius: 20px; }
.rows summary { align-items: center; display: flex; gap: 16px; justify-content: space-between; list-style: none; padding: 20px 24px; }
.rows summary::-webkit-details-marker { display: none; }
.rows summary:focus-visible { border-radius: 20px; outline: 2px solid var(--site-primary); outline-offset: 2px; }
.plus { flex: none; height: 16px; position: relative; width: 16px; }
.plus::before, .plus::after { background: var(--site-primary); border-radius: 2px; content: ''; left: 0; position: absolute; top: 7px; transition: transform .2s; height: 2.5px; width: 16px; }
.plus::after { transform: rotate(90deg); }
.rows details[open] .plus::after { transform: rotate(0deg); }
.rows details :deep(.rich-p), .rows details :deep(.rich-list) { margin: -8px 24px 20px; }
@media (prefers-reduced-motion: reduce) { .plus::before, .plus::after { transition: none; } }
</style>
