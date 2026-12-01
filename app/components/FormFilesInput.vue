<script setup lang="ts">
// A form's "Photos or files" question on a client site. Each file uploads as soon as it's chosen; the form sends
// the upload ids with the reply. Tap to choose (phones offer the camera), or drag files on.
const props = defineProps<{ id: string, formId: string, required: boolean, invalid: boolean, preview: boolean }>()
const ids = defineModel<string[]>({ default: () => [] })
const busy = defineModel<number>('busy', { default: 0 })

interface Picked { key: string, name: string, size: number, thumb: string, id: string | null, error: string }
const picked = ref<Picked[]>([])
const dragging = ref(false)
const input = ref<HTMLInputElement | null>(null)
const accept = FORM_FILES.types.join(',')
const room = computed(() => FORM_FILES.max - picked.value.filter(p => !p.error).length)
const note = ref('')

function sync() {
    ids.value = picked.value.flatMap(p => (p.id ? [p.id] : []))
}

async function add(list: FileList | File[] | null | undefined) {
    note.value = ''
    if (props.preview || !list?.length) return
    const files = [...list]
    if (files.length > room.value) note.value = `You can attach up to ${FORM_FILES.max} files.`
    for (const file of files.slice(0, Math.max(0, room.value))) {
        const p: Picked = reactive({ key: crypto.randomUUID(), name: file.name, size: file.size, thumb: file.type.startsWith('image/') ? URL.createObjectURL(file) : '', id: null, error: '' })
        picked.value.push(p)
        if (file.size > FORM_FILES.maxBytes) {
            p.error = 'Too big. The limit is 10 MB.'
            continue
        }
        if (!FORM_FILES.types.includes(file.type) && !/\.(jpe?g|png|webp|gif|avif|pdf)$/i.test(file.name)) {
            p.error = 'Choose a photo or a PDF.'
            continue
        }
        busy.value++
        const body = new FormData()
        body.append('file', file)
        try {
            const res = await $fetch<{ id: string }>(`/api/public/forms/${props.formId}/files`, { method: 'POST', body })
            p.id = res.id
            sync()
        } catch (err) {
            p.error = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t attach it. Try again.'
        } finally {
            busy.value--
        }
    }
}

function remove(p: Picked) {
    if (p.thumb) URL.revokeObjectURL(p.thumb)
    picked.value = picked.value.filter(x => x !== p)
    note.value = ''
    sync()
}
function onPick(e: Event) {
    const el = e.target as HTMLInputElement
    add(el.files)
    el.value = ''
}
function onDrop(e: DragEvent) {
    dragging.value = false
    add(e.dataTransfer?.files)
}
onBeforeUnmount(() => picked.value.forEach(p => p.thumb && URL.revokeObjectURL(p.thumb)))
const size = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
</script>

<template>
    <div class="files">
        <label
            v-if="room > 0"
            class="drop"
            :class="{ over: dragging, bad: invalid }"
            @dragover.prevent="dragging = true"
            @dragleave="dragging = false"
            @drop.prevent="onDrop"
        >
            <input :id="id" ref="input" type="file" multiple :accept="accept" class="vh" :aria-invalid="invalid" :required="required && !ids.length" :disabled="preview" @change="onPick">
            <b>{{ picked.length ? 'Add more' : 'Choose photos or files' }}</b>
            <span>or drag them here. Photos or PDF, up to 10 MB each, {{ FORM_FILES.max }} at most.</span>
        </label>
        <p v-if="note" class="note" role="status">{{ note }}</p>
        <ul v-if="picked.length" class="list">
            <li v-for="p in picked" :key="p.key" :class="{ err: p.error }">
                <img v-if="p.thumb" :src="p.thumb" alt="" class="thumb">
                <span v-else class="thumb doc" aria-hidden="true">PDF</span>
                <span class="meta">
                    <span class="name">{{ p.name }}</span>
                    <span class="sub">{{ p.error || (p.id ? size(p.size) : 'Attaching…') }}</span>
                </span>
                <button type="button" class="x" :aria-label="`Remove ${p.name}`" @click="remove(p)">✕</button>
            </li>
        </ul>
    </div>
</template>

<style scoped>
.files { display: flex; flex-direction: column; gap: 10px; }
.vh { height: 1px; opacity: 0; overflow: hidden; position: absolute; width: 1px; }
.drop {
    align-items: center;
    background: var(--site-bg);
    border: 2px dashed color-mix(in srgb, var(--site-text) 30%, transparent);
    border-radius: min(var(--site-radius), 8px);
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 22px 16px;
    position: relative;
    text-align: center;
}
.drop:hover, .drop.over { border-color: var(--site-primary); }
.drop:focus-within { border-color: var(--site-primary); outline: 2px solid color-mix(in srgb, var(--site-primary) 30%, transparent); }
.drop.bad { border-color: #a3261b; }
.drop b { color: var(--site-primary); font-size: 16px; }
.drop span { color: var(--site-muted); font-size: 14px; }
.note { color: var(--site-muted); font-size: 14px; margin: 0; }
.list { display: flex; flex-direction: column; gap: 8px; list-style: none; margin: 0; padding: 0; }
.list li { align-items: center; background: var(--site-surface); border-radius: min(var(--site-radius), 8px); display: flex; gap: 12px; padding: 8px 8px 8px 8px; }
.thumb { border-radius: 6px; flex: none; height: 44px; object-fit: cover; width: 44px; }
.doc { align-items: center; background: color-mix(in srgb, var(--site-text) 10%, transparent); color: var(--site-muted); display: flex; font-size: 12px; font-weight: 800; justify-content: center; }
.meta { display: flex; flex: 1; flex-direction: column; min-width: 0; }
.name { color: var(--site-heading); font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sub { color: var(--site-muted); font-size: 13px; }
.err .sub { color: #a3261b; }
.x { background: none; border: 0; border-radius: 50%; color: var(--site-muted); cursor: pointer; flex: none; font-size: 14px; height: 40px; width: 40px; }
.x:hover { background: color-mix(in srgb, var(--site-text) 8%, transparent); }
</style>
