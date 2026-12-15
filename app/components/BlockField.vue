<script setup lang="ts">
// One editable field of a block (or of one item in a block's list): text, long text, formatted text, link,
// image (with the media picker), choice, or form.
import type { BlockField } from '#shared/utils/blockTypes'

const props = defineProps<{
    field: BlockField
    value: unknown
    id: string
    siteId?: string
    pages?: { title: string, path: string }[]
    forms?: FormDefinition[]
}>()
const emit = defineEmits<{ input: [value: string], pick: [item: MediaItem] }>()
const val = computed(() => String(props.value ?? (props.field.kind === 'select' ? props.field.options?.[0]?.value ?? '' : '')))
const read = (e: Event) => (e.target as HTMLInputElement).value
// Highlight button on heading fields, only when the site's theme has the highlighter on
const theme = inject<Ref<SiteTheme>>('siteTheme', ref({}))
const canMark = computed(() => props.field.kind === 'text' && (props.field.mark || props.field.key === 'heading') && theme.value.highlight === 'marker')
const input = ref<HTMLInputElement | null>(null)
/** Wraps the selected words in ==…== (or takes the marks off if they're already highlighted) */
function highlight() {
    const el = input.value
    if (!el) return
    const s = el.selectionStart ?? 0
    const e = el.selectionEnd ?? 0
    const v = el.value
    let next: string
    let from = s
    let to = e
    if (v.slice(s - 2, s) === '==' && v.slice(e, e + 2) === '==') {
        next = v.slice(0, s - 2) + v.slice(s, e) + v.slice(e + 2)
        from = s - 2
        to = e - 2
    }
    else {
        // Leave spaces outside the marks, or they won't count as a highlight
        while (from < to && v[from] === ' ') from++
        while (to > from && v[to - 1] === ' ') to--
        if (from === to) return
        next = `${v.slice(0, from)}==${v.slice(from, to)}==${v.slice(to)}`
        from += 2
        to += 2
    }
    emit('input', next)
    nextTick(() => {
        el.focus()
        el.setSelectionRange(from, to)
    })
}
// Menu blocks pick one of the site's food menus; Portfolio blocks one of its picture categories (both provided by the editor)
const foodMenus = inject<Ref<FoodMenu[]>>('siteFoodMenus', ref([]))
const library = inject<Ref<PortfolioImage[]>>('sitePortfolio', ref([]))
const categories = computed(() => {
    const list = mediaCategoriesOf(library.value)
    return val.value && !list.some(c => c.toLowerCase() === val.value.toLowerCase()) ? [...list, val.value] : list
})
</script>

<template>
    <div class="field">
        <label :id="`${id}-label`" :for="field.kind === 'rich' ? undefined : id">{{ field.label }}</label>
        <RichEditor v-if="field.kind === 'rich'" :id="id" :model-value="val" :full="!!field.full" :label="field.label" :min-height="field.full ? 160 : 72" @update:model-value="emit('input', $event)" />
        <textarea v-else-if="field.kind === 'textarea'" :id="id" class="inp" rows="4" :value="val" @input="emit('input', read($event))" />
        <select v-else-if="field.kind === 'select'" :id="id" class="inp" :value="val" @change="emit('input', read($event))">
            <option v-for="o in field.options" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
        <template v-else-if="field.kind === 'form'">
            <select :id="id" class="inp" :value="val" @change="emit('input', read($event))">
                <option value="">Choose a form…</option>
                <option v-for="form in forms" :key="form.id" :value="form.id">{{ form.name }}</option>
            </select>
            <NuxtLink v-if="siteId" class="help" :to="`/sites/${siteId}/forms`">Edit forms and see replies</NuxtLink>
        </template>
        <template v-else-if="field.kind === 'foodMenu'">
            <select :id="id" class="inp" :value="val" @change="emit('input', read($event))">
                <option value="">All menus, with tabs</option>
                <option v-for="m in foodMenus" :key="m.id" :value="m.id">{{ m.name }}</option>
            </select>
            <NuxtLink v-if="siteId" class="help" :to="`/sites/${siteId}/food`">Edit menus in Food &amp; drink</NuxtLink>
        </template>
        <template v-else-if="field.kind === 'mediaCategory'">
            <select :id="id" class="inp" :value="val" @change="emit('input', read($event))">
                <option value="">{{ categories.length ? 'Choose a category…' : 'No categories yet' }}</option>
                <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
            </select>
            <NuxtLink v-if="siteId" class="help" :to="`/sites/${siteId}/media`">Put pictures in categories in Media</NuxtLink>
        </template>
        <template v-else>
            <span v-if="canMark" class="mark-row">
                <input :id="id" ref="input" class="inp" type="text" :value="val" @input="emit('input', read($event))">
                <button class="btn btn-ghost btn-sm mark-btn" type="button" :aria-describedby="`${id}-mark-help`" @mousedown.prevent @click="highlight">Highlight</button>
            </span>
            <span v-if="canMark" :id="`${id}-mark-help`" class="help">Select words and press Highlight. They show with a marker swipe, as set in Theme.</span>
            <input v-else :id="id" class="inp" type="text" :value="val" :list="field.kind === 'url' ? `${id}-pages` : undefined" @input="emit('input', read($event))">
            <datalist v-if="field.kind === 'url'" :id="`${id}-pages`">
                <option v-for="p in pages" :key="p.path" :value="p.path">{{ p.title }}</option>
            </datalist>
            <span v-if="field.kind === 'image' && siteId" class="img-row">
                <img v-if="val" :src="val" alt="" class="img-thumb">
                <MediaPicker :site-id="siteId" @pick="emit('pick', $event)" />
                <button v-if="val" class="btn btn-plain btn-sm" type="button" @click="emit('input', '')">Remove</button>
            </span>
        </template>
        <span v-if="field.help" class="help">{{ field.help }}</span>
    </div>
</template>

<style scoped>
.field label { font-size: 14px; }
.inp { font-size: 15px; height: 42px; }
textarea.inp { height: auto; line-height: 1.5; min-height: 84px; padding: 10px 12px; resize: vertical; }
.mark-row { display: flex; gap: 8px; }
.mark-row .inp { flex: 1; min-width: 0; }
.mark-btn { flex: none; min-height: 42px; }
.img-row { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
.img-thumb { border-radius: 4px; height: 40px; object-fit: cover; width: 56px; }
</style>
