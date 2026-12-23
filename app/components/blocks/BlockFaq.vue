<script setup lang="ts">
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, style?: string, open?: string, search?: string, topics?: string, items?: { question?: string, answer?: string, topic?: string }[] }>()
const rows = computed(() => choice('faq', 'style', props.style) === 'rows')
const oneAtATime = computed(() => choice('faq', 'open', props.open) === 'one')
const list = ref<HTMLElement | null>(null)
// Optional search box and topic buttons (from each question's topic), for long lists
const searchable = computed(() => choice('faq', 'search', props.search) === 'yes')
const topicList = computed(() => {
    if (choice('faq', 'topics', props.topics) !== 'yes') return []
    const counts = new Map<string, number>()
    for (const i of props.items ?? []) for (const t of topicsOf(i.topic)) counts.set(t, (counts.get(t) ?? 0) + 1)
    return [...counts].map(([name, count]) => ({ name, count }))
})
// A question can sit under more than one topic: “Rides, Membership”
const topicsOf = (raw?: string) => (raw ?? '').split(',').map(t => t.trim()).filter(Boolean)
const query = ref('')
const topic = ref('')
const plain = (s?: string) => (s ?? '').replace(/[*_=#>\[\]()`-]/g, ' ').toLowerCase()
const shown = computed(() => (props.items ?? []).map((item, i) => ({ item, i })).filter(({ item }) => {
    if (topic.value && !topicsOf(item.topic).includes(topic.value)) return false
    const q = query.value.trim().toLowerCase()
    return !q || q.split(/\s+/).every(w => plain(item.question).includes(w) || plain(item.answer).includes(w))
}))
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
            <div v-if="searchable || topicList.length" class="tools">
                <input v-if="searchable" v-model="query" class="find" type="search" placeholder="Search the questions" aria-label="Search the questions">
                <div v-if="topicList.length" class="topics" role="group" aria-label="Show questions about">
                    <button type="button" :aria-pressed="!topic" :class="{ on: !topic }" @click="topic = ''">All ({{ items?.length ?? 0 }})</button>
                    <button v-for="t in topicList" :key="t.name" type="button" :aria-pressed="topic === t.name" :class="{ on: topic === t.name }" @click="topic = topic === t.name ? '' : t.name">{{ t.name }} ({{ t.count }})</button>
                </div>
            </div>
            <div ref="list" class="list" :class="{ rows }">
                <details v-for="{ item, i } in shown" :key="i" @toggle="toggled">
                    <summary>{{ item.question }}<span v-if="rows" class="plus" aria-hidden="true" /></summary>
                    <RichText :text="item.answer" class="blk-muted" />
                </details>
            </div>
            <p v-if="!shown.length" class="none blk-muted" role="status">No questions match that. Try other words.</p>
        </div>
    </section>
</template>

<style scoped>
.narrow { max-width: 820px; }
.tools { display: flex; flex-direction: column; gap: 16px; margin-bottom: 24px; }
.find { background: var(--site-bg); border: 1px solid color-mix(in srgb, currentcolor 22%, transparent); border-radius: var(--site-input-radius, 8px); color: inherit; font: inherit; padding: 12px 14px; width: 100%; }
.find:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 1px; }
.topics { display: flex; flex-wrap: wrap; gap: 8px; }
.topics button { background: none; border: 1px solid color-mix(in srgb, currentcolor 25%, transparent); border-radius: 999px; color: inherit; cursor: pointer; font: inherit; font-size: 13px; letter-spacing: .04em; padding: 5px 12px; text-transform: uppercase; }
.topics button.on { background: var(--site-primary); border-color: var(--site-primary); color: var(--site-primary-text); }
.topics button:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 2px; }
.none { margin: 16px 0 0; }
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
