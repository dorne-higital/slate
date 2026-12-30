<script setup lang="ts">
definePageMeta({ layout: 'cms', middleware: 'auth' })
const route = useRoute()
const siteId = String(route.params.siteId)
const siteRole = useSiteRole(siteId)
const { me } = useMe()

const { data: items } = await useAsyncData(`media-${siteId}`, () => useRequestFetch()<MediaItem[]>(`/api/sites/${siteId}/media`), { default: () => [] })
useHead({ title: 'Media · Slate' })

const canEdit = computed(() => ROLE_RANK[siteRole.value] >= ROLE_RANK.editor)
const { upload, uploading, error } = useMediaUpload(siteId)
const search = ref(typeof useRoute().query.q === 'string' ? String(useRoute().query.q) : '')
const selectedId = ref<string | null>(null)
const selected = computed(() => items.value.find(m => m.id === selectedId.value) ?? null)
useRevealOnPhone(selectedId, '.side', 1000)
// Filter: every file, the starred ones, or one portfolio category
const view = ref<{ kind: 'all' | 'favourites' | 'category', category?: string }>({ kind: 'all' })
const categories = computed(() => mediaCategoriesOf(items.value))
const inCategory = (m: MediaItem, c: string) => m.categories.some(x => x.toLowerCase() === c.toLowerCase())
const countIn = (c: string) => items.value.filter(m => inCategory(m, c)).length
const favouriteCount = computed(() => items.value.filter(m => m.favourite).length)
const shown = computed(() => items.value.filter((m) => {
    if (search.value.trim() && !m.filename.toLowerCase().includes(search.value.trim().toLowerCase())) return false
    if (view.value.kind === 'favourites') return m.favourite
    if (view.value.kind === 'category') return inCategory(m, view.value.category!)
    return true
}))
watch(categories, (list) => {
    if (view.value.kind === 'category' && !list.some(c => c.toLowerCase() === view.value.category!.toLowerCase())) view.value = { kind: 'all' }
})
const replace = (updated: MediaItem[]) => {
    const byId = new Map(updated.map(u => [u.id, u]))
    items.value = items.value.map(m => byId.get(m.id) ?? m)
}
const failed = ref('')
async function patch(m: MediaItem, body: { favourite?: boolean, categories?: string[] }) {
    failed.value = ''
    try {
        replace([await $fetch<MediaItem>(`/api/sites/${siteId}/media/${m.id}`, { method: 'PATCH', body })])
    } catch {
        failed.value = 'That didn’t save. Check your connection and try again.'
    }
}
const toggleFavourite = (m: MediaItem) => patch(m, { favourite: !m.favourite })

// Categories on the chosen picture
const newCategory = ref('')
watch(selectedId, () => (newCategory.value = ''))
function addCategory() {
    const c = cleanMediaCategory(newCategory.value)
    if (!selected.value || !c) return
    newCategory.value = ''
    patch(selected.value, { categories: [...selected.value.categories, c] })
}
const removeCategory = (m: MediaItem, c: string) => patch(m, { categories: m.categories.filter(x => x !== c) })

// Choosing several pictures at once
const picking = ref(false)
const picked = ref<Set<string>>(new Set())
function setPicking(v: boolean) {
    picking.value = v
    picked.value = new Set()
}
function togglePick(id: string) {
    const next = new Set(picked.value)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    picked.value = next
}
function onTile(m: MediaItem) {
    if (picking.value) togglePick(m.id)
    else selectedId.value = m.id
}
const pickAll = () => (picked.value = new Set(shown.value.map(m => m.id)))
const bulkCategory = ref('')
const busy = ref(false)
async function bulk(body: { favourite?: boolean, addCategory?: string, removeCategory?: string }) {
    if (!picked.value.size) return
    busy.value = true
    failed.value = ''
    try {
        replace(await $fetch<MediaItem[]>(`/api/sites/${siteId}/media/bulk`, { method: 'POST', body: { ids: [...picked.value], ...body } }))
        if (body.addCategory) bulkCategory.value = ''
    } catch (e: any) {
        failed.value = e?.data?.statusMessage ?? 'That didn’t save. Check your connection and try again.'
    } finally {
        busy.value = false
    }
}

// Renaming or removing the category being viewed
const renaming = ref(false)
const renameTo = ref('')
const confirmRemoveCategory = ref(false)
watch(view, () => {
    renaming.value = false
    confirmRemoveCategory.value = false
}, { deep: true })
async function changeCategory(to: string) {
    if (view.value.kind !== 'category') return
    const from = view.value.category!
    failed.value = ''
    try {
        await $fetch(`/api/sites/${siteId}/media/categories`, { method: 'POST', body: { from, to } })
        items.value = await $fetch<MediaItem[]>(`/api/sites/${siteId}/media`)
        view.value = to ? { kind: 'category', category: cleanMediaCategory(to) } : { kind: 'all' }
    } catch {
        failed.value = 'That didn’t save. Check your connection and try again.'
    }
}
const totalSize = computed(() => items.value.reduce((n, m) => n + m.size, 0))

const dragging = ref(false)
async function addFiles(files: FileList | File[] | null | undefined) {
    if (!files?.length) return
    const added = await upload(files)
    items.value = [...added, ...items.value]
    if (added.length === 1) selectedId.value = added[0]!.id
}
function onDrop(e: DragEvent) {
    dragging.value = false
    if (canEdit.value) addFiles(e.dataTransfer?.files)
}
function onPick(e: Event) {
    const input = e.target as HTMLInputElement
    addFiles(input.files)
    input.value = ''
}

const altDraft = ref('')
watch(selected, m => (altDraft.value = m?.alt ?? ''), { immediate: true })
const saved = ref(false)
async function saveAlt() {
    if (!selected.value) return
    const updated = await $fetch<MediaItem>(`/api/sites/${siteId}/media/${selected.value.id}`, { method: 'PATCH', body: { alt: altDraft.value } })
    items.value = items.value.map(m => m.id === updated.id ? updated : m)
    saved.value = true
    setTimeout(() => (saved.value = false), 1500)
}

const confirmDelete = ref(false)
watch(selectedId, () => (confirmDelete.value = false))
async function remove() {
    if (!selected.value) return
    const id = selected.value.id
    await $fetch(`/api/sites/${siteId}/media/${id}`, { method: 'DELETE' })
    items.value = items.value.filter(m => m.id !== id)
    selectedId.value = null
}

const copied = ref(false)
async function copyAddress() {
    if (!selected.value) return
    try {
        await navigator.clipboard.writeText(new URL(selected.value.url, location.origin).href)
        copied.value = true
        setTimeout(() => (copied.value = false), 1500)
    } catch {
        // Clipboard blocked: the address is shown to copy by hand
    }
}
const isImage = (m: MediaItem) => m.contentType.startsWith('image/')
</script>

<template>
    <div class="page" @dragover.prevent="dragging = canEdit" @dragleave.self="dragging = false" @drop.prevent="onDrop">
        <div class="head">
            <div>
                <h1>Media</h1>
                <p class="muted sub">{{ items.length }} {{ items.length === 1 ? 'file' : 'files' }} · {{ formatBytes(totalSize) }}</p>
            </div>
            <label v-if="canEdit" class="btn btn-dark">
                {{ uploading ? `Uploading ${uploading}…` : 'Upload files' }}
                <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/avif,application/pdf" class="visually-hidden" @change="onPick">
            </label>
        </div>

        <p v-if="error" class="error-box" role="alert">{{ error }}</p>

        <p v-if="failed" class="error-box" role="alert">{{ failed }}</p>

        <div class="tools">
            <label class="search">
                <span class="visually-hidden">Search files</span>
                <input v-model="search" class="inp" type="search" placeholder="Search by file name">
            </label>
            <button v-if="canEdit && items.length" type="button" class="btn btn-ghost btn-sm" :aria-pressed="picking" @click="setPicking(!picking)">{{ picking ? 'Done choosing' : 'Choose several' }}</button>
        </div>

        <div v-if="items.length" class="filters" role="group" aria-label="Show">
            <button type="button" :class="{ on: view.kind === 'all' }" :aria-pressed="view.kind === 'all'" @click="view = { kind: 'all' }">All files</button>
            <button type="button" :class="{ on: view.kind === 'favourites' }" :aria-pressed="view.kind === 'favourites'" @click="view = { kind: 'favourites' }"><span aria-hidden="true">★</span> Favourites <span class="n">{{ favouriteCount }}</span></button>
            <button v-for="c in categories" :key="c" type="button" :class="{ on: view.kind === 'category' && view.category === c }" :aria-pressed="view.kind === 'category' && view.category === c" @click="view = { kind: 'category', category: c }">{{ c }} <span class="n">{{ countIn(c) }}</span></button>
        </div>
        <p v-if="items.length && !categories.length && !favouriteCount" class="muted small hint">
            Star your best pictures, or put them in categories like “Weddings” or “Kitchens”. A Portfolio block on any page then shows them, and keeps up as you add more.
        </p>

        <div v-if="canEdit && view.kind === 'category'" class="cat-tools">
            <template v-if="renaming">
                <form class="row" @submit.prevent="changeCategory(renameTo); renaming = false">
                    <label class="visually-hidden" for="rename-cat">New name</label>
                    <input id="rename-cat" v-model="renameTo" class="inp inp-sm" maxlength="40">
                    <button class="btn btn-dark btn-sm" type="submit" :disabled="!renameTo.trim()">Rename</button>
                    <button class="btn btn-plain btn-sm" type="button" @click="renaming = false">Cancel</button>
                </form>
            </template>
            <template v-else-if="confirmRemoveCategory">
                <span class="confirm">Take every picture out of “{{ view.category }}”? The pictures stay in Media.
                    <button class="btn btn-sm del" type="button" @click="changeCategory('')">Remove category</button>
                    <button class="btn btn-plain btn-sm" type="button" @click="confirmRemoveCategory = false">Keep</button>
                </span>
            </template>
            <template v-else>
                <button class="btn btn-plain btn-sm" type="button" @click="renameTo = view.category!; renaming = true">Rename “{{ view.category }}”</button>
                <button class="btn btn-plain btn-sm danger" type="button" @click="confirmRemoveCategory = true">Remove category</button>
            </template>
        </div>

        <div v-if="picking" class="bulk" role="region" aria-label="Change the chosen pictures">
            <b>{{ picked.size }} chosen</b>
            <button type="button" class="btn btn-plain btn-sm" @click="picked.size === shown.length ? (picked = new Set()) : pickAll()">{{ picked.size === shown.length && shown.length ? 'Choose none' : 'Choose all shown' }}</button>
            <span class="sep" aria-hidden="true" />
            <button type="button" class="btn btn-ghost btn-sm" :disabled="!picked.size || busy" @click="bulk({ favourite: true })">★ Star</button>
            <button type="button" class="btn btn-ghost btn-sm" :disabled="!picked.size || busy" @click="bulk({ favourite: false })">Unstar</button>
            <form class="row" @submit.prevent="bulk({ addCategory: bulkCategory })">
                <label class="visually-hidden" for="bulk-cat">Category</label>
                <input id="bulk-cat" v-model="bulkCategory" class="inp inp-sm" list="media-cats" maxlength="40" placeholder="Category name">
                <button class="btn btn-ghost btn-sm" type="submit" :disabled="!picked.size || !bulkCategory.trim() || busy">Add to category</button>
            </form>
            <button v-if="view.kind === 'category'" type="button" class="btn btn-plain btn-sm" :disabled="!picked.size || busy" @click="bulk({ removeCategory: view.category })">Take out of “{{ view.category }}”</button>
        </div>
        <datalist id="media-cats"><option v-for="c in categories" :key="c" :value="c" /></datalist>

        <div class="two">
            <section class="panel lib" :class="{ drag: dragging }" aria-label="Files">
                <div v-if="!items.length" class="empty">
                    <b>Drop images here, or press Upload files</b>
                    <span class="muted">JPG, PNG, WebP, GIF, AVIF or PDF, up to 10 MB each.</span>
                </div>
                <p v-else-if="!shown.length" class="muted pad">{{ view.kind === 'favourites' ? 'No favourites yet. Press the star on a picture to add it.' : 'No files match.' }}</p>
                <ul v-else class="grid">
                    <li v-for="m in shown" :key="m.id" class="cell">
                        <button type="button" class="tile" :class="{ on: picking ? picked.has(m.id) : m.id === selectedId }" :aria-pressed="picking ? picked.has(m.id) : m.id === selectedId" @click="onTile(m)">
                            <img v-if="isImage(m)" :src="m.url" :alt="m.alt || ''" loading="lazy">
                            <span v-else class="doc" aria-hidden="true">PDF</span>
                            <span class="tile-name">{{ m.filename }}</span>
                            <span v-if="picking" class="check" :class="{ yes: picked.has(m.id) }" aria-hidden="true">✓</span>
                        </button>
                        <button
                            v-if="isImage(m) && (canEdit || m.favourite) && !picking"
                            type="button"
                            class="star"
                            :class="{ yes: m.favourite }"
                            :aria-label="m.favourite ? `Unstar ${m.filename}` : `Star ${m.filename}`"
                            :aria-pressed="m.favourite"
                            :disabled="!canEdit"
                            @click="toggleFavourite(m)"
                        >
                            ★
                        </button>
                    </li>
                </ul>
                <div v-if="dragging" class="drop-hint" aria-hidden="true">Drop to upload</div>
            </section>

            <aside class="panel side" aria-label="File details">
                <template v-if="selected">
                    <img v-if="isImage(selected)" :src="selected.url" :alt="selected.alt || ''" class="preview">
                    <a v-else :href="selected.url" target="_blank" rel="noopener" class="btn btn-ghost">Open PDF</a>
                    <b class="fname">{{ selected.filename }}</b>
                    <span class="muted small">
                        {{ formatBytes(selected.size) }}<template v-if="selected.width"> · {{ selected.width }} × {{ selected.height }}</template>
                        · {{ new Date(selected.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) }}
                    </span>
                    <form v-if="isImage(selected)" class="field" @submit.prevent="saveAlt">
                        <label for="alt">Describe the image</label>
                        <textarea id="alt" v-model="altDraft" class="inp" rows="2" maxlength="300" :disabled="!canEdit" placeholder="e.g. Oak dining table in a sunny kitchen" />
                        <span class="help">Read out by screen readers. Used when you pick this image.</span>
                        <div v-if="canEdit" class="row">
                            <button class="btn btn-ghost btn-sm" type="submit">Save description</button>
                            <span v-if="saved" class="muted small" role="status">Saved.</span>
                        </div>
                    </form>
                    <div v-if="isImage(selected)" class="field">
                        <span class="lbl">Portfolio</span>
                        <button type="button" class="btn btn-ghost btn-sm fav" :class="{ yes: selected.favourite }" :aria-pressed="selected.favourite" :disabled="!canEdit" @click="toggleFavourite(selected)">
                            <span aria-hidden="true">★</span> {{ selected.favourite ? 'Favourite' : 'Add to favourites' }}
                        </button>
                        <ul v-if="selected.categories.length" class="cats">
                            <li v-for="c in selected.categories" :key="c">
                                {{ c }}
                                <button v-if="canEdit" type="button" :aria-label="`Take out of ${c}`" @click="removeCategory(selected, c)">✕</button>
                            </li>
                        </ul>
                        <form v-if="canEdit" class="row" @submit.prevent="addCategory">
                            <label class="visually-hidden" for="add-cat">Add a category</label>
                            <input id="add-cat" v-model="newCategory" class="inp inp-sm" list="media-cats" maxlength="40" placeholder="Add a category, e.g. Weddings">
                            <button class="btn btn-ghost btn-sm" type="submit" :disabled="!newCategory.trim()">Add</button>
                        </form>
                        <span class="help">Portfolio blocks show your favourites or a category.</span>
                    </div>
                    <div class="row">
                        <button class="btn btn-ghost btn-sm" type="button" @click="copyAddress">{{ copied ? 'Copied' : 'Copy address' }}</button>
                        <template v-if="canEdit">
                            <button v-if="!confirmDelete" class="btn btn-plain btn-sm danger" type="button" @click="confirmDelete = true">Delete</button>
                            <span v-else class="confirm">Pages using it will show a gap.
                                <button class="btn btn-sm del" type="button" @click="remove">Delete file</button>
                                <button class="btn btn-plain btn-sm" type="button" @click="confirmDelete = false">Keep</button>
                            </span>
                        </template>
                    </div>
                </template>
                <p v-else class="muted">Choose a file to see its details.</p>
            </aside>
        </div>
    </div>
</template>

<style scoped>
.page { display: flex; flex-direction: column; gap: 20px; }
.head { align-items: flex-start; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; }
.head label { cursor: pointer; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
.sub { margin: 4px 0 0; }
.tools { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; }
.search { flex: 1; max-width: 360px; min-width: 200px; }
.filters { display: flex; flex-wrap: wrap; gap: 8px; }
.filters button { align-items: center; background: var(--white); border: 1.5px solid var(--input-border); border-radius: 999px; cursor: pointer; display: inline-flex; font: inherit; font-size: 14px; font-weight: 600; gap: 6px; min-height: 36px; padding: 6px 14px; }
.filters button.on { background: var(--quarry); border-color: var(--quarry); color: var(--white); }
.filters .n { font-size: 12px; opacity: .65; }
.hint { margin: -8px 0 0; max-width: 680px; }
.cat-tools { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; margin-top: -8px; }
.bulk { align-items: center; background: var(--white); border: 1.5px solid var(--quarry); border-radius: var(--radius-lg); display: flex; flex-wrap: wrap; gap: 8px; padding: 10px 14px; position: sticky; top: 8px; z-index: 5; }
.sep { background: var(--input-border); height: 24px; width: 1px; }
.inp-sm { font-size: 14px; height: 36px; max-width: 220px; }
.cell { position: relative; }
.star { align-items: center; background: rgb(255 255 255 / 92%); border: 0; border-radius: 50%; box-shadow: 0 1px 4px rgb(0 0 0 / 18%); color: #b9b9b9; cursor: pointer; display: flex; font-size: 17px; height: 32px; justify-content: center; position: absolute; right: 10px; top: 10px; width: 32px; }
.star.yes { color: var(--lichen-edge); }
.star:disabled { cursor: default; }
.check { align-items: center; background: rgb(255 255 255 / 92%); border: 2px solid var(--input-border); border-radius: 6px; color: transparent; display: flex; font-size: 14px; font-weight: 800; height: 26px; justify-content: center; left: 10px; position: absolute; top: 10px; width: 26px; }
.check.yes { background: var(--quarry); border-color: var(--quarry); color: var(--white); }
.tile { position: relative; }
.lbl { font-size: 14px; font-weight: 600; }
.fav { align-self: flex-start; }
.fav.yes span { color: var(--lichen-edge); }
.cats { display: flex; flex-wrap: wrap; gap: 6px; list-style: none; margin: 4px 0 0; padding: 0; }
.cats li { align-items: center; background: var(--mist); border-radius: 999px; display: inline-flex; font-size: 13px; font-weight: 600; gap: 4px; padding: 4px 6px 4px 12px; }
.cats button { background: none; border: 0; border-radius: 50%; cursor: pointer; font-size: 11px; height: 22px; width: 22px; }
.cats button:hover { background: rgb(0 0 0 / 8%); }
.two { align-items: start; display: grid; gap: 24px; grid-template-columns: minmax(0, 1fr) 320px; }
.lib { min-height: 320px; padding: 16px; position: relative; }
.lib.drag { box-shadow: 0 0 0 3px var(--quarry); }
.drop-hint { align-items: center; background: rgb(255 255 255 / 85%); border-radius: inherit; display: flex; font-size: 18px; font-weight: 700; inset: 0; justify-content: center; position: absolute; }
.empty { align-items: center; border: 2px dashed var(--input-border); border-radius: var(--radius-lg); display: flex; flex-direction: column; gap: 6px; justify-content: center; min-height: 280px; padding: 24px; text-align: center; }
.pad { padding: 8px; }
.grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); list-style: none; margin: 0; padding: 0; }
.tile { background: none; border: 0; border-radius: var(--radius); cursor: pointer; display: flex; flex-direction: column; gap: 6px; padding: 4px; text-align: left; width: 100%; }
.tile img, .doc { aspect-ratio: 1; background: var(--mist); border-radius: var(--radius); object-fit: cover; width: 100%; }
.doc { align-items: center; color: var(--text-muted); display: flex; font-weight: 800; justify-content: center; }
.tile-name { font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tile.on { outline: 3px solid var(--quarry); }
.side { display: flex; flex-direction: column; gap: 12px; padding: 20px; position: sticky; top: 16px; }
.preview { background: var(--mist); border-radius: var(--radius); max-height: 260px; object-fit: contain; width: 100%; }
.fname { overflow-wrap: anywhere; }
.small { font-size: 13px; }
.field label { font-size: 14px; }
textarea.inp { height: auto; line-height: 1.5; padding: 10px 12px; resize: vertical; }
.row { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.danger { color: var(--danger); }
.confirm { align-items: center; color: var(--danger); display: flex; flex-wrap: wrap; font-size: 13px; gap: 6px; }
.del { background: var(--danger); color: var(--white); }
@media (max-width: 1000px) { .two { grid-template-columns: minmax(0, 1fr); } .side { position: static; } }
</style>
