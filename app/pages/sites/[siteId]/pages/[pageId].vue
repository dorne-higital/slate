<script setup lang="ts">
definePageMeta({ layout: false, middleware: 'auth' })

interface EditorPageData {
    id: string
    parentId: string | null
    title: string
    path: string
    status: PageStatus
    blocks: Block[]
    seoTitle: string | null
    seoDescription: string | null
    shareImage: string | null
    noIndex: boolean
    hasUnpublishedChanges: boolean
    kind: 'page' | 'project' | 'system' | 'event'
    event?: EventMeta | null
    project: ProjectMeta | null
}

const route = useRoute()
const siteId = String(route.params.siteId)
const pageId = String(route.params.pageId)
const fetcher = useRequestFetch()

const [{ data: site }, { data: loaded, error }, { data: allPages, refresh: refreshPages }, { data: menus }] = await Promise.all([
    useAsyncData(`site-${siteId}`, () => fetcher(`/api/sites/${siteId}`)),
    useAsyncData(`page-${pageId}`, () => fetcher<EditorPageData>(`/api/sites/${siteId}/pages/${pageId}`)),
    useAsyncData(`pages-${siteId}`, () => fetcher<PageListItem[]>(`/api/sites/${siteId}/pages`)),
    useAsyncData(`menus-${siteId}`, () => fetcher(`/api/sites/${siteId}/menus`))
])
// Layout › Closing section: shown above the footer on pages and projects without a form, as on the live site
const { data: everyPage } = await useAsyncData(`pages-all-${siteId}`, () => fetcher<PageListItem[]>(`/api/sites/${siteId}/pages`, { query: { projects: '1' } }).catch(() => []))
const closingRow = computed(() => (site.value?.theme as SiteTheme | undefined)?.closing ? everyPage.value?.find(p => p.path === '/_closing' && p.kind === 'system') : undefined)
const { data: closingPage } = await useAsyncData(`closing-${siteId}`, () => (closingRow.value ? fetcher<EditorPageData>(`/api/sites/${siteId}/pages/${closingRow.value.id}`).catch(() => null) : Promise.resolve(null)), { watch: [closingRow] })
const { data: forms } = await useAsyncData(`forms-${siteId}`, () => fetcher<FormDefinition[]>(`/api/sites/${siteId}/forms`))
provide('siteForms', computed(() => Object.fromEntries((forms.value ?? []).map(f => [f.id, f]))))
provide('blockPreview', true)
// The editor shows theme-only tools (Highlight button, tinted backgrounds) only when the site's theme uses them
provide('siteTheme', computed(() => (site.value?.theme ?? {}) as SiteTheme))
provide('siteSocials', computed(() => ((site.value as { socials?: SiteSocials } | null)?.socials ?? {}) as SiteSocials))
provide('siteBusiness', computed(() => (site.value as { business?: BusinessDetails } | null)?.business ?? null))
const { data: projectCards } = await useAsyncData(`projects-${siteId}`, () => fetcher<{ title: string, path: string, status: string, project: ProjectMeta }[]>(`/api/sites/${siteId}/projects`))
provide('siteProjects', computed(() => (projectCards.value ?? []).filter(p => p.status === 'published').map(p => ({ title: p.title, path: p.path, category: p.project.category ?? '', summary: p.project.summary ?? '', cover: p.project.cover ?? '', coverAlt: p.project.coverAlt ?? '', year: p.project.year ?? '', featured: !!p.project.featured }))))
// Event blocks preview the site's published events; an event page previews its own header and date picker
const { data: eventRows } = await useAsyncData(`events-${siteId}`, () => fetcher<EditorEvent[]>(`/api/sites/${siteId}/events`).catch(() => []))
const eventNow = ukNow()
const withLeft = (e: EditorEvent) => eventOccurrences(e.event, eventNow).map(o => ({ ...o, left: e.event.places ? Math.max(0, e.event.places - (e.taken[o.key] ?? 0)) : null }))
provide('siteEvents', computed(() => (eventRows.value ?? []).filter(e => e.status === 'published')
    .flatMap(e => withLeft(e).map(o => ({ ...o, title: e.title, path: e.path, category: e.event.category, summary: e.event.summary, cover: e.event.cover, coverAlt: e.event.coverAlt, place: e.event.place, price: e.event.price, who: e.event.who, featured: e.event.featured, places: e.event.places })))
    .sort((a, b) => a.key.localeCompare(b.key))))
const thisEvent = computed<EventPageInfo | null>(() => {
    const e = loaded.value?.kind === 'event' ? (eventRows.value ?? []).find(x => x.id === loaded.value!.id) : undefined
    return e ? { meta: e.event, upcoming: withLeft(e) } : null
})
provide('siteEvent', thisEvent)
provide('sitePageTitle', computed(() => page.title))
// Menu and Portfolio blocks preview the site's real menus (without hidden items, as visitors see them) and its starred or categorised pictures
const { data: foodMenus } = await useAsyncData(`food-menus-${siteId}`, () => fetcher<FoodMenu[]>(`/api/sites/${siteId}/food-menus`).catch(() => []))
provide('siteFoodMenus', computed(() => (foodMenus.value ?? []).map(m => ({ ...m, sections: m.sections.map(s => ({ ...s, items: s.items.filter(i => !i.hidden) })) }))))
const { data: library } = await useAsyncData(`portfolio-library-${siteId}`, () => fetcher<MediaItem[]>(`/api/sites/${siteId}/media`, { query: { images: '1' } }).catch(() => []))
provide('sitePortfolio', computed(() => (library.value ?? []).filter(m => m.favourite || m.categories.length)))
provide('siteIntegrations', computed(() => (site.value?.integrations ?? {}) as SiteIntegrations))
const { data: posts } = await useAsyncData(`posts-${siteId}`, () => fetcher<{ title: string, slug: string, excerpt: string, body: string, coverImage: string, publishedAt: string | null, state: string, categoryName: string | null }[]>(`/api/sites/${siteId}/posts`))
provide('sitePosts', computed(() => (posts.value ?? [])
    .filter(p => p.state === 'published')
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
    .map(p => ({ title: p.title, slug: p.slug, summary: postSummary(p), coverImage: p.coverImage || null, publishedAt: p.publishedAt!, category: p.categoryName ? { name: p.categoryName } : null }))))
if (error.value) throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })

const page = reactive({
    title: loaded.value!.title,
    seoTitle: loaded.value!.seoTitle ?? '',
    seoDescription: loaded.value!.seoDescription ?? '',
    shareImage: loaded.value!.shareImage ?? '',
    noIndex: loaded.value!.noIndex
})
const blocks = ref<Block[]>(structuredClone(toRaw(loaded.value!.blocks)))
const status = ref<PageStatus>(loaded.value!.status)
const unpublished = ref(loaded.value!.hasUnpublishedChanges)
// ?block=<id> (from Site health) opens with that block selected
const selectedId = ref<string | null>(typeof route.query.block === 'string' && loaded.value?.blocks.some(b => b.id === route.query.block) ? route.query.block : null)
const leftTab = ref<'pages' | 'add'>('add')
// On phones the side panels are sheets that slide up over the page: which one is open
const sheet = ref<'add' | 'pages' | 'block' | 'page' | null>(null)
const isPhone = ref(false)
const device = ref<'desktop' | 'tablet' | 'phone'>('desktop')

useHead(() => ({
    title: `${page.title} · Editor`,
    link: [{ rel: 'stylesheet', href: themeFontsHref(site.value?.theme as SiteTheme) }]
}))

const selected = computed(() => blocks.value.find(b => b.id === selectedId.value) ?? null)
const linkTargets = computed(() => (allPages.value ?? []).map(p => ({ title: p.title, path: p.path })))
const themeVars = computed(() => siteThemeVars(site.value?.theme as SiteTheme))
const liveUrl = computed(() => {
    if (!site.value) return '#'
    const host = site.value.liveAddress
    // System pages have no address of their own: show the 404 page at an address that doesn't exist
    const path = loaded.value!.kind === 'system' ? '/this-page-does-not-exist' : loaded.value!.path
    return `${host.includes('localhost') ? 'http' : 'https'}://${host}${path}`
})

// ── Undo ──
const history: string[] = []
function snapshot() {
    history.push(JSON.stringify(blocks.value))
    if (history.length > 50) history.shift()
}
function undo() {
    const prev = history.pop()
    if (prev) {
        blocks.value = JSON.parse(prev)
        if (selectedId.value && !blocks.value.some(b => b.id === selectedId.value)) selectedId.value = null
        queueSave()
    }
}

// ── Saving: every change is saved as a draft a moment after you stop typing ──
type SaveState = 'saved' | 'pending' | 'saving' | 'error'
const saveState = ref<SaveState>('saved')
let timer: ReturnType<typeof setTimeout> | undefined
let typingSnapshotTaken = false

function queueSave() {
    unpublished.value = true
    saveState.value = 'pending'
    clearTimeout(timer)
    timer = setTimeout(save, 700)
}

async function save() {
    clearTimeout(timer)
    saveState.value = 'saving'
    typingSnapshotTaken = false
    try {
        const res = await $fetch<EditorPageData>(`/api/sites/${siteId}/pages/${pageId}`, {
            method: 'PATCH',
            body: { title: page.title, blocks: blocks.value, seoTitle: page.seoTitle || null, seoDescription: page.seoDescription || null, shareImage: page.shareImage || null, noIndex: page.noIndex }
        })
        unpublished.value = res.hasUnpublishedChanges
        saveState.value = saveState.value === 'saving' ? 'saved' : saveState.value
    } catch {
        saveState.value = 'error'
    }
}

function onFieldChange() {
    if (!typingSnapshotTaken) {
        snapshot()
        typingSnapshotTaken = true
    }
    queueSave()
}

const saveText = computed(() => ({
    saved: unpublished.value ? 'Draft saved. Not published yet.' : 'Everything is published.',
    pending: 'Saving…',
    saving: 'Saving…',
    error: 'Couldn’t save. Check your connection; we’ll try again when you next change something.'
})[saveState.value])

// ── Blocks ──
function addBlock(type: string) {
    snapshot()
    const block = newBlock(type)
    const at = selected.value ? blocks.value.indexOf(selected.value) + 1 : blocks.value.length
    blocks.value.splice(at, 0, block)
    selectedId.value = block.id
    queueSave()
}

// Event pages start with the standard header; clicking it turns it into an Event header block at the top
function customiseEventHeader() {
    snapshot()
    const block = newBlock('eventHeader')
    blocks.value.unshift(block)
    selectedId.value = block.id
    queueSave()
}

function move(i: number, dir: -1 | 1) {
    snapshot()
    const [b] = blocks.value.splice(i, 1)
    blocks.value.splice(i + dir, 0, b!)
    queueSave()
}

// ── Block library: grouped, searchable, without blocks for sections this site has hidden ──
const { me } = useMe()
const hiddenSections = computed(() => me.value?.sites.find(s => s.id === siteId)?.hiddenSections ?? [])
const blockSearch = ref('')
const blockGroups = computed(() => {
    const q = blockSearch.value.trim().toLowerCase()
    return BLOCK_GROUPS
        .map(name => ({ name, blocks: BLOCK_TYPES.filter(b => b.group === name && blockShown(b.type, hiddenSections.value) && (!b.onlyOn || b.onlyOn === loaded.value?.kind) && !(b.type === 'eventHeader' && blocks.value.some(x => x.type === 'eventHeader')) && (!q || b.name.toLowerCase().includes(q) || b.desc.toLowerCase().includes(q))) }))
        .filter(g => g.blocks.length)
})

// ── Drag and drop: move a block by its handle, or drag a new block in from the library ──
const drag = ref<{ from: number } | { type: string } | null>(null)
const dropAt = ref<number | null>(null)
function startMove(e: DragEvent, i: number) {
    drag.value = { from: i }
    e.dataTransfer?.setData('text/plain', blocks.value[i]!.id)
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
    const frame = (e.target as HTMLElement).closest('.blk-frame')
    if (frame && e.dataTransfer) e.dataTransfer.setDragImage(frame, 24, 24)
}
function startNew(e: DragEvent, type: string) {
    drag.value = { type }
    e.dataTransfer?.setData('text/plain', type)
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy'
}
function overBlock(e: DragEvent, i: number) {
    if (!drag.value) return
    e.preventDefault()
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    dropAt.value = e.clientY > rect.top + rect.height / 2 ? i + 1 : i
}
function overEmpty(e: DragEvent) {
    if (!drag.value) return
    e.preventDefault()
    dropAt.value = blocks.value.length
}
function endDrag() {
    drag.value = null
    dropAt.value = null
}
function dropBlock() {
    const d = drag.value
    let at = dropAt.value
    endDrag()
    if (!d || at === null) return
    if ('from' in d) {
        if (at === d.from || at === d.from + 1) return
        snapshot()
        const [b] = blocks.value.splice(d.from, 1)
        if (d.from < at) at--
        blocks.value.splice(at, 0, b!)
        selectedId.value = b!.id
    } else {
        snapshot()
        const block = newBlock(d.type)
        blocks.value.splice(at, 0, block)
        selectedId.value = block.id
    }
    queueSave()
}

function duplicate(i: number) {
    snapshot()
    const copy = { ...structuredClone(toRaw(blocks.value[i]!)), id: crypto.randomUUID() }
    blocks.value.splice(i + 1, 0, copy)
    selectedId.value = copy.id
    queueSave()
}

function remove(i: number) {
    snapshot()
    blocks.value.splice(i, 1)
    selectedId.value = null
    queueSave()
}

// ── Publishing ──
const publishing = ref(false)
async function publish() {
    publishing.value = true
    try {
        if (saveState.value !== 'saved') await save()
        const res = await $fetch<EditorPageData>(`/api/sites/${siteId}/pages/${pageId}/publish`, { method: 'POST' })
        status.value = res.status
        unpublished.value = res.hasUnpublishedChanges
        await refreshPages()
    } catch {
        saveState.value = 'error'
    } finally {
        publishing.value = false
    }
}

// ── History: every publish is kept; restoring puts it back as the draft ──
interface Version { id: string, title: string, createdAt: string, by: string | null, blockCount: number, summary: string, live: boolean }
const historyOpen = ref(false)
const versions = ref<Version[] | null>(null)
const historyError = ref('')
const restoring = ref<string | null>(null)
async function openHistory() {
    historyOpen.value = true
    historyError.value = ''
    versions.value = null
    try {
        versions.value = await $fetch<Version[]>(`/api/sites/${siteId}/pages/${pageId}/versions`)
    } catch {
        historyError.value = 'Couldn’t load the history. Please try again.'
    }
}
async function restoreVersion(v: Version) {
    restoring.value = v.id
    historyError.value = ''
    try {
        if (saveState.value !== 'saved') await save()
        snapshot()
        const res = await $fetch<EditorPageData>(`/api/sites/${siteId}/pages/${pageId}/versions/${v.id}`, { method: 'POST' })
        blocks.value = structuredClone(res.blocks)
        selectedId.value = null
        unpublished.value = res.hasUnpublishedChanges
        historyOpen.value = false
    } catch {
        historyError.value = 'Couldn’t restore that version. Please try again.'
    } finally {
        restoring.value = null
    }
}
const versionWhen = (iso: string) => new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

// ── New page ──
const newTitle = ref('')
const newUnder = ref<string>('')
const creating = ref(false)
async function createPage() {
    if (!newTitle.value.trim()) return
    creating.value = true
    try {
        if (saveState.value !== 'saved') await save()
        const created = await $fetch<EditorPageData>(`/api/sites/${siteId}/pages`, { method: 'POST', body: { title: newTitle.value, parentId: newUnder.value || null } })
        await navigateTo(`/sites/${siteId}/pages/${created.id}`)
    } finally {
        creating.value = false
    }
}

// ── Phones ──
function scrollBlockToTop(id: string) {
    const el = document.querySelector(`[data-block-id="${id}"]`)
    if (!el) return
    const top = (document.querySelector('.ed .top') as HTMLElement | null)?.offsetHeight ?? 0
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - top - 8, behavior: 'smooth' })
}
function selectBlock(id: string) {
    selectedId.value = id
    if (isPhone.value) {
        sheet.value = 'block'
        nextTick(() => scrollBlockToTop(id))
    }
}
function openSheet(which: 'add' | 'pages' | 'page' | 'block') {
    if (which === 'add' || which === 'pages') leftTab.value = which
    if (which === 'page') selectedId.value = null
    sheet.value = sheet.value === which ? null : which
}
// A block chosen any other way (added, duplicated) opens its settings too; a removed one closes them
watch(selectedId, (id, old) => {
    if (!isPhone.value) return
    if (id && id !== old) selectBlock(id)
    else if (!id && sheet.value === 'block') sheet.value = null
})
let phoneQuery: MediaQueryList | null = null
function onPhoneChange() {
    isPhone.value = !!phoneQuery?.matches
    if (!isPhone.value) sheet.value = null
}

function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape' && sheet.value) sheet.value = null
    const target = e.target as HTMLElement
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable
    if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.shiftKey && !typing) {
        e.preventDefault()
        undo()
    }
}

onMounted(() => {
    window.addEventListener('keydown', onKey)
    phoneQuery = window.matchMedia('(max-width: 800px)')
    phoneQuery.addEventListener('change', onPhoneChange)
    onPhoneChange()
    // Opened on a particular block (from Site health): bring it into view
    if (selectedId.value) nextTick(() => document.querySelector(`[data-block-id="${selectedId.value}"]`)?.scrollIntoView({ block: 'center' }))
})
onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKey)
    phoneQuery?.removeEventListener('change', onPhoneChange)
    if (saveState.value === 'pending') save()
})
onBeforeRouteLeave(async () => {
    if (saveState.value === 'pending') await save()
})

const confirmDeletePage = ref(false)
const deletePageError = ref('')
async function deletePage() {
    deletePageError.value = ''
    try {
        await $fetch(`/api/sites/${siteId}/pages/${pageId}`, { method: 'DELETE' })
        await navigateTo(`/sites/${siteId}/pages`)
    } catch (err) {
        deletePageError.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t delete the page. Please try again.'
    }
}
</script>

<template>
    <div class="ed" :class="{ 'sheet-open': sheet }">
        <header class="top">
            <NuxtLink class="ib" :to="loaded?.kind === 'project' ? `/sites/${siteId}/projects` : loaded?.kind === 'event' ? `/sites/${siteId}/events` : `/sites/${siteId}/pages`" :aria-label="loaded?.kind === 'project' ? 'Back to projects' : loaded?.kind === 'event' ? 'Back to events' : 'Back to pages'">
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
            </NuxtLink>
            <div class="title">
                <b>{{ page.title }}</b>
                <span :class="{ err: saveState === 'error' }" aria-live="polite">{{ saveText }}</span>
            </div>
            <div class="seg" role="group" aria-label="Preview size">
                <button v-for="d in (['desktop', 'tablet', 'phone'] as const)" :key="d" type="button" :class="{ on: device === d }" :aria-pressed="device === d" @click="device = d">
                    {{ d[0]!.toUpperCase() + d.slice(1) }}
                </button>
            </div>
            <div class="top-actions">
                <button class="ib" type="button" aria-label="Undo" title="Undo (Ctrl/Cmd Z)" @click="undo">
                    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 5L3 9l4 4M3 9h9a5 5 0 0 1 0 10h-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
                </button>
                <CmsHelpLink screen="editor" class="ed-help" />
                <button class="btn btn-ghost" type="button" @click="openHistory">History</button>
                <a v-if="status === 'published' && loaded?.path !== '/_offline'" class="btn btn-ghost" :href="liveUrl" target="_blank" rel="noopener">View live</a>
                <button class="btn btn-dark publish" type="button" :disabled="publishing || !unpublished" @click="publish">
                    {{ publishing ? 'Publishing…' : unpublished ? 'Publish' : 'Published' }}
                </button>
            </div>
        </header>

        <div class="body">
            <aside class="left" :class="{ open: sheet === 'add' || sheet === 'pages' }" :aria-label="isPhone ? (leftTab === 'add' ? 'Add a block' : 'Pages') : undefined">
                <div class="sheet-head">
                    <b>{{ leftTab === 'add' ? 'Add a block' : 'Pages' }}</b>
                    <button class="btn btn-ghost btn-sm" type="button" @click="sheet = null">Done</button>
                </div>
                <div class="tabs" role="tablist" aria-label="Left panel">
                    <button type="button" role="tab" :aria-selected="leftTab === 'pages'" :class="{ on: leftTab === 'pages' }" @click="leftTab = 'pages'">Pages</button>
                    <button type="button" role="tab" :aria-selected="leftTab === 'add'" :class="{ on: leftTab === 'add' }" @click="leftTab = 'add'">Add a block</button>
                </div>

                <div v-if="leftTab === 'pages'" class="panel-body">
                    <nav class="tree" aria-label="Pages">
                        <NuxtLink
                            v-for="p in allPages"
                            :key="p.id"
                            :to="`/sites/${siteId}/pages/${p.id}`"
                            :class="{ on: p.id === pageId }"
                            :style="{ paddingLeft: `${12 + (p.path === '/' ? 0 : p.path.split('/').length - 2) * 16}px` }"
                            :aria-current="p.id === pageId ? 'page' : undefined"
                        >
                            {{ p.title }} <small v-if="p.status === 'draft'">Draft</small>
                        </NuxtLink>
                    </nav>
                    <form class="new" @submit.prevent="createPage">
                        <b>New page</b>
                        <div class="field"><label for="np-title">Title</label><input id="np-title" v-model="newTitle" class="inp" type="text" required></div>
                        <div class="field">
                            <label for="np-under">Put it under</label>
                            <select id="np-under" v-model="newUnder" class="inp">
                                <option value="">Nothing (top level)</option>
                                <option v-for="p in allPages?.filter(p => p.path !== '/')" :key="p.id" :value="p.id">{{ p.title }}</option>
                            </select>
                        </div>
                        <button class="btn btn-ghost" type="submit" :disabled="creating">{{ creating ? 'Adding…' : 'Add page' }}</button>
                    </form>
                </div>

                <div v-else class="panel-body">
                    <label class="visually-hidden" for="blk-search">Find a block</label>
                    <input id="blk-search" v-model="blockSearch" class="inp blk-search" type="search" placeholder="Find a block">
                    <p class="muted hint">{{ isPhone ? 'Tap' : 'Click' }} to add {{ selected ? 'under the selected block' : 'to the end' }}{{ isPhone ? '.' : ', or drag onto the page.' }}</p>
                    <details v-for="(g, gi) in blockGroups" :key="g.name" class="grp" :open="!!blockSearch.trim() || gi === 0 || undefined">
                        <summary><span>{{ g.name }}</span><span class="grp-n">{{ g.blocks.length }}</span></summary>
                        <div class="grp-items">
                            <div v-for="b in g.blocks" :key="b.type" class="lib-row">
                                <button class="lib" type="button" draggable="true" :aria-description="b.desc" @click="addBlock(b.type)" @dragstart="startNew($event, b.type)" @dragend="endDrag">{{ b.name }}</button>
                                <span class="info" tabindex="0" :aria-label="`About ${b.name}: ${b.desc}`" :data-tip="b.desc">i</span>
                            </div>
                        </div>
                    </details>
                    <p v-if="!blockGroups.length" class="muted hint">No blocks match.</p>
                </div>
            </aside>

            <main class="canvas-wrap" aria-label="Page canvas" @click.self="selectedId = null">
                <div class="canvas blocks-area page-area" :class="device" :style="themeVars">
                    <div class="shared">
                        <SiteHeader :name="site?.name ?? ''" :items="menus?.header ?? []" :theme="(site?.theme as SiteTheme)" :socials="(site?.socials as SiteSocials)" preview :compact="device === 'phone'" />
                        <NuxtLink class="tag" :to="`/sites/${siteId}/menus`">Header, shared on every page. Edit in Menus</NuxtLink>
                    </div>
                    <div v-if="loaded?.kind === 'project' && loaded.project" class="shared">
                        <ProjectHeader :title="page.title" :project="loaded.project" :path="loaded.path" :theme="(site?.theme ?? {}) as SiteTheme" />
                        <NuxtLink class="tag" :to="`/sites/${siteId}/projects`">Project details. Edit in Projects</NuxtLink>
                    </div>
                    <div v-if="loaded?.kind === 'event' && thisEvent && !blocks.some(b => b.type === 'eventHeader')" class="shared ev-head">
                        <EventHeader :title="page.title" :info="thisEvent" />
                        <button class="blk-hit" type="button" aria-label="Customise the event header: its style, background and what it shows" @click="customiseEventHeader" />
                        <span class="tag show">Click to change its style and what it shows</span>
                    </div>

                    <div
                        v-for="(b, i) in blocks"
                        :key="b.id"
                        class="blk-frame"
                        :data-block-id="b.id"
                        :class="{ 'sel': b.id === selectedId, 'drop-before': dropAt === i, 'drop-after': dropAt === blocks.length && i === blocks.length - 1, 'is-dragging': drag && 'from' in drag && drag.from === i }"
                        @dragover="overBlock($event, i)"
                        @drop.prevent="dropBlock"
                    >
                        <button class="blk-hit" type="button" :aria-label="`Select ${findBlockType(b.type)?.name ?? b.type} block`" @click="selectBlock(b.id)" />
                        <div v-if="b.id === selectedId" class="blk-bar" role="toolbar" :aria-label="`${findBlockType(b.type)?.name} block tools`">
                            <span class="drag-handle" draggable="true" title="Drag to move" @dragstart="startMove($event, i)" @dragend="endDrag">
                                <svg width="12" height="16" viewBox="0 0 12 16" aria-hidden="true"><g fill="currentColor"><circle cx="3" cy="3" r="1.4" /><circle cx="9" cy="3" r="1.4" /><circle cx="3" cy="8" r="1.4" /><circle cx="9" cy="8" r="1.4" /><circle cx="3" cy="13" r="1.4" /><circle cx="9" cy="13" r="1.4" /></g></svg>
                                {{ findBlockType(b.type)?.name }}
                            </span>
                            <button class="ib" type="button" aria-label="Move up" :disabled="i === 0" @click="move(i, -1)">
                                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M4 7l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
                            </button>
                            <button class="ib" type="button" aria-label="Move down" :disabled="i === blocks.length - 1" @click="move(i, 1)">
                                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M4 9l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
                            </button>
                            <button class="ib" type="button" aria-label="Duplicate" @click="duplicate(i)">
                                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 5h8v8H5zM3 11V3h8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" /></svg>
                            </button>
                            <button class="ib" type="button" aria-label="Delete" @click="remove(i)">
                                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4h10M6 4V2.5h4V4M4.5 4l.7 9.5h5.6l.7-9.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
                            </button>
                        </div>
                        <BlockView :block="b" />
                    </div>

                    <div v-if="!blocks.length" class="empty" :class="{ 'drop-here': dropAt === 0 }" @dragover="overEmpty" @drop.prevent="dropBlock">
                        <b>This page has no blocks yet</b>
                        <span>{{ isPhone ? 'Tap Add a block below to pick one.' : 'Pick one from Add a block on the left.' }}</span>
                    </div>

                    <div v-if="closingPage?.blocks?.length && loaded?.kind !== 'system' && !blocks.some(b => b.type === 'form')" class="shared">
                        <BlockRenderer :blocks="closingPage.blocks" />
                        <NuxtLink class="tag" :to="`/sites/${siteId}/pages/${closingRow!.id}`">Closing section, shared on every page. Edit it here</NuxtLink>
                    </div>

                    <div class="shared foot">
                        <SiteFooter :name="site?.name ?? ''" :items="menus?.footer ?? []" :legal="menus?.legal ?? []" :theme="(site?.theme as SiteTheme)" :socials="(site?.socials as SiteSocials)" :business="((site as { business?: BusinessDetails } | null)?.business)" preview />
                        <NuxtLink class="tag" :to="`/sites/${siteId}/menus`">Footer, shared on every page. Edit in Menus</NuxtLink>
                    </div>
                </div>
            </main>

            <aside class="right" :class="{ open: sheet === 'block' || sheet === 'page' }" aria-label="Block settings">
                <div class="sheet-head">
                    <b>{{ selected ? `Edit ${(findBlockType(selected.type)?.name ?? 'block').toLowerCase()}` : 'Page settings' }}</b>
                    <button class="btn btn-ghost btn-sm" type="button" @click="sheet = null">Done</button>
                </div>
                <BlockInspector v-if="selected" :key="selected.id" :block="selected" :pages="linkTargets" :forms="forms ?? []" :site-id="siteId" @change="onFieldChange" />
                <div v-else class="page-settings">
                    <div class="insp-head">
                        <b>Page settings</b>
                        <span class="muted">Select a block on the page to change it.</span>
                    </div>
                    <div class="field"><label for="ps-title">Page title</label><input id="ps-title" v-model="page.title" class="inp" type="text" @input="queueSave"></div>
                    <div class="field">
                        <span class="lbl">Address</span>
                        <span v-if="loaded?.kind === 'system'" class="addr">Shown wherever an address doesn’t exist</span>
                        <span v-else class="addr">{{ loaded?.path }}</span>
                    </div>
                    <div class="field">
                        <label for="ps-seo-title">Title in search results</label>
                        <input id="ps-seo-title" v-model="page.seoTitle" class="inp" type="text" :placeholder="page.title" @input="queueSave">
                    </div>
                    <div class="field">
                        <label for="ps-seo-desc">Description in search results</label>
                        <textarea id="ps-seo-desc" v-model="page.seoDescription" class="inp" rows="4" @input="queueSave" />
                        <span class="help">One or two sentences. {{ page.seoDescription.length }}/160</span>
                    </div>
                    <div class="field">
                        <label for="ps-share">Share image</label>
                        <input id="ps-share" v-model="page.shareImage" class="inp" type="text" placeholder="https://…" @input="queueSave">
                        <span class="help">Shown when someone posts a link to this page.</span>
                    </div>
                    <label class="check"><input v-model="page.noIndex" type="checkbox" @change="queueSave">Hide this page from search engines</label>
                    <NuxtLink class="help" :to="`/sites/${siteId}/seo`">See search details for every page</NuxtLink>
                    <div v-if="loaded?.path !== '/' && loaded?.kind !== 'project' && loaded?.kind !== 'event' && loaded?.kind !== 'system'" class="del-zone">
                        <button v-if="!confirmDeletePage" class="btn btn-plain btn-sm del-link" type="button" @click="confirmDeletePage = true">Delete this page…</button>
                        <div v-else class="del-confirm" role="alert">
                            <span>Delete <b>{{ page.title }}</b>? Links to it will stop working. This can’t be undone.</span>
                            <p v-if="deletePageError" class="del-err">{{ deletePageError }}</p>
                            <span class="del-row">
                                <button class="btn btn-sm del-btn" type="button" @click="deletePage">Delete page</button>
                                <button class="btn btn-plain btn-sm" type="button" @click="confirmDeletePage = false">Keep it</button>
                            </span>
                        </div>
                    </div>
                </div>
            </aside>
        </div>
        <nav class="dock" aria-label="Editor panels">
            <button type="button" :class="{ on: sheet === 'add' }" :aria-pressed="sheet === 'add'" @click="openSheet('add')">
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" /></svg>
                Add a block
            </button>
            <button v-if="selected" type="button" :class="{ on: sheet === 'block' }" :aria-pressed="sheet === 'block'" @click="sheet === 'block' ? sheet = null : selectBlock(selected.id)">
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h8M15 6h1M4 14h1M8 14h8M12 4v4M5 12v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
                Edit block
            </button>
            <button type="button" :class="{ on: sheet === 'page' }" :aria-pressed="sheet === 'page'" @click="openSheet('page')">
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3h6l3 3v11H6zM12 3v3h3M8.5 10h4M8.5 13h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" /></svg>
                Page settings
            </button>
            <button type="button" :class="{ on: sheet === 'pages' }" :aria-pressed="sheet === 'pages'" @click="openSheet('pages')">
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 5h12M4 10h12M4 15h12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
                Pages
            </button>
        </nav>
        <div v-if="historyOpen" class="hist-back" @click.self="historyOpen = false" @keydown.esc="historyOpen = false">
            <div class="panel hist" role="dialog" aria-modal="true" aria-labelledby="hist-h">
                <div class="hist-head">
                    <h2 id="hist-h">History</h2>
                    <button class="ib" type="button" aria-label="Close" @click="historyOpen = false">✕</button>
                </div>
                <p class="muted">Every time this page is published, a copy is kept (the last 30). Restoring one puts it back as your draft, so you can check it before publishing.</p>
                <p v-if="historyError" class="error-box" role="alert">{{ historyError }}</p>
                <p v-if="!versions && !historyError" class="muted">Loading…</p>
                <p v-else-if="versions && !versions.length" class="muted">Nothing yet. A copy is kept from the next time you publish.</p>
                <ol v-else-if="versions" class="hist-list">
                    <li v-for="v in versions" :key="v.id">
                        <span class="hist-text">
                            <b>{{ versionWhen(v.createdAt) }}<span v-if="v.live" class="live-tag">Live now</span></b>
                            <span class="muted">{{ v.by ? `Published by ${v.by.split(' ')[0]}` : 'Published' }} · {{ v.blockCount }} {{ v.blockCount === 1 ? 'block' : 'blocks' }}<template v-if="v.summary"> · {{ v.summary }}</template></span>
                        </span>
                        <button class="btn btn-ghost btn-sm" type="button" :disabled="!!restoring" @click="restoreVersion(v)">{{ restoring === v.id ? 'Restoring…' : v.live ? 'Back to this' : 'Restore' }}</button>
                    </li>
                </ol>
            </div>
        </div>
    </div>
</template>

<style scoped>
.del-zone { border-top: 1px solid var(--line-soft); padding-top: 14px; }
.del-link { color: var(--danger); }
.del-confirm { background: #fbeceb; border-radius: var(--radius); display: flex; flex-direction: column; font-size: 14px; gap: 10px; padding: 12px; }
.del-err { color: var(--danger); margin: 0; }
.del-row { display: flex; gap: 8px; }
.del-btn { background: var(--danger); color: var(--white); }
.ed { display: flex; flex-direction: column; height: 100vh; }

.top { align-items: center; background: var(--white); border-bottom: 1px solid var(--line); display: flex; flex: none; gap: 16px; padding: 10px 16px; }
.title { display: flex; flex: 1; flex-direction: column; min-width: 0; }
.title b { font-size: 16px; }
.title span { color: var(--text-muted); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.title span.err { color: var(--danger); }
.top-actions { align-items: center; display: flex; gap: 10px; }
.hist-back { align-items: center; background: rgb(20 24 33 / 45%); display: flex; inset: 0; justify-content: center; padding: 16px; position: fixed; z-index: 80; }
.hist { display: flex; flex-direction: column; gap: 12px; max-height: 85vh; max-width: 620px; overflow: auto; padding: 20px 22px; width: 100%; }
.hist-head { align-items: center; display: flex; justify-content: space-between; }
.hist-head h2 { font-size: 20px; margin: 0; }
.hist p { margin: 0; }
.hist-list { display: flex; flex-direction: column; list-style: none; margin: 0; padding: 0; }
.hist-list li { align-items: center; border-top: 1px solid var(--line-soft); display: flex; gap: 14px; justify-content: space-between; padding: 12px 0; }
.hist-text { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.hist-text .muted { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.live-tag { background: color-mix(in srgb, var(--ok) 16%, transparent); border-radius: 999px; color: var(--ok-text); font-size: 11.5px; font-weight: 700; margin-left: 8px; padding: 2px 8px; }

.ib { align-items: center; background: transparent; border: 0; border-radius: var(--radius); color: var(--quarry); cursor: pointer; display: inline-flex; height: 36px; justify-content: center; width: 36px; }
.ib:hover:not(:disabled) { background: var(--mist); }
.ib:disabled { cursor: default; opacity: .35; }

.seg { background: var(--mist); border-radius: var(--radius-lg); display: inline-flex; gap: 2px; padding: 3px; }
.seg button { background: transparent; border: 0; border-radius: var(--radius); color: var(--text-body); cursor: pointer; font-family: inherit; font-size: 14px; font-weight: 600; height: 32px; padding: 0 12px; }
.seg button.on { background: var(--white); box-shadow: 0 1px 2px rgb(46 52 69 / 15%); color: var(--quarry); }

.body { display: grid; flex: 1; grid-template-columns: 260px minmax(0, 1fr) 320px; min-height: 0; }

.left, .right { background: var(--white); overflow-y: auto; }
.left { border-right: 1px solid var(--line); }
.right { border-left: 1px solid var(--line); padding: 20px; }

.tabs { border-bottom: 1px solid var(--line-soft); display: flex; }
.tabs button { background: none; border: 0; border-bottom: 2px solid transparent; color: var(--text-muted); cursor: pointer; flex: 1; font-family: inherit; font-size: 14px; font-weight: 700; height: 46px; }
.tabs button.on { border-bottom-color: var(--quarry); color: var(--quarry); }
.panel-body { display: flex; flex-direction: column; gap: 8px; padding: 14px; }
.hint { margin: 0 0 6px; }

.blk-search { font-size: 14px; height: 38px; }
.grp { border-bottom: 1px solid var(--line-soft); }
.grp summary { align-items: center; cursor: pointer; display: flex; font-size: 13px; font-weight: 700; gap: 8px; justify-content: space-between; list-style: none; padding: 9px 2px; text-transform: none; }
.grp summary::-webkit-details-marker { display: none; }
.grp summary::before { border: solid var(--text-muted); border-width: 0 2px 2px 0; content: ''; height: 6px; margin-right: 4px; transform: rotate(-45deg); transition: transform .15s; width: 6px; }
.grp[open] summary::before { transform: rotate(45deg); }
.grp summary span:first-of-type { flex: 1; }
.grp-n { background: var(--mist); border-radius: 999px; color: var(--text-muted); font-size: 11px; padding: 1px 7px; }
.grp-items { display: flex; flex-direction: column; gap: 6px; padding: 0 0 10px; }
.lib-row { align-items: center; display: flex; gap: 6px; position: relative; }
.lib { background: var(--white); border: 1.5px solid var(--line); border-radius: var(--radius); color: var(--quarry); cursor: grab; flex: 1; font-family: inherit; font-size: 14px; font-weight: 600; padding: 8px 12px; text-align: left; }
.lib:hover { border-color: var(--quarry); }
.info { align-items: center; border: 1.5px solid var(--line); border-radius: 50%; color: var(--text-muted); cursor: help; display: inline-flex; flex: none; font-family: Georgia, serif; font-size: 12px; font-style: italic; font-weight: 700; height: 22px; justify-content: center; width: 22px; }
.info:hover, .info:focus-visible { border-color: var(--quarry); color: var(--quarry); outline: none; }
.info::after { background: var(--quarry); border-radius: var(--radius); bottom: calc(100% + 6px); color: var(--white); content: attr(data-tip); font-family: inherit; font-size: 13px; font-style: normal; font-weight: 500; left: 0; line-height: 1.4; opacity: 0; padding: 8px 10px; pointer-events: none; position: absolute; right: 0; transition: opacity .12s; z-index: 10; }
.info:hover::after, .info:focus-visible::after, .info:focus::after { opacity: 1; }
.sheet-head, .dock { display: none; }

.tree { display: flex; flex-direction: column; gap: 2px; }
.tree a { border-radius: var(--radius); color: var(--quarry); font-size: 15px; padding: 8px 12px; text-decoration: none; }
.tree a:hover { background: var(--mist); }
.tree a.on { background: var(--quarry); color: var(--white); }
.tree small { color: inherit; font-size: 12px; opacity: .7; }
.new { border-top: 1px solid var(--line-soft); display: flex; flex-direction: column; gap: 12px; margin-top: 12px; padding-top: 14px; }
.new .inp { font-size: 15px; height: 42px; }
.new label { font-size: 14px; }

.canvas-wrap { background: #dfe2e8; overflow-y: auto; padding: 28px; }
.canvas { background: var(--site-bg); box-shadow: 0 0 0 1px var(--line); margin: 0 auto; max-width: 1200px; transition: max-width .2s; }
.canvas.tablet { max-width: 820px; }
.canvas.phone { max-width: 390px; }

.shared { position: relative; }
.shared .tag { background: var(--mist); border-radius: 999px; bottom: 6px; color: var(--text-muted); font-size: 12px; font-weight: 600; opacity: 0; padding: 3px 9px; position: absolute; right: 8px; text-decoration: none; transition: opacity .15s; }
.shared:hover .tag, .shared .tag:focus-visible { opacity: 1; }
.ev-head .tag.show { pointer-events: none; z-index: 2; }
.ev-head:hover { outline: 2px dashed var(--line); outline-offset: -2px; }
.canvas { color: var(--site-text); font-family: var(--site-body-font); }

.blk-frame { position: relative; }
.ev-head .blk-hit, .blk-frame .blk-hit { background: transparent; border: 0; cursor: pointer; inset: 0; position: absolute; z-index: 2; }
.blk-frame:hover::after, .blk-frame.sel::after { content: ''; inset: 0; pointer-events: none; position: absolute; z-index: 3; }
.blk-frame:hover::after { box-shadow: inset 0 0 0 2px var(--split); }
.blk-frame.sel::after { box-shadow: inset 0 0 0 3px var(--lichen); }
.blk-frame .blk-hit:focus-visible { outline: 3px solid var(--lichen); outline-offset: -3px; }

.blk-bar { align-items: center; background: var(--quarry); border-radius: var(--radius); color: var(--white); display: flex; gap: 2px; left: 12px; padding: 3px 3px 3px 12px; position: absolute; top: 12px; z-index: 4; }
.blk-bar > span { font-size: 13px; font-weight: 700; margin-right: 8px; }
.blk-bar .ib { color: var(--white); height: 30px; width: 30px; }
.blk-bar .ib:hover:not(:disabled) { background: var(--heather); }

.empty { align-items: center; color: var(--site-muted); display: flex; flex-direction: column; gap: 6px; padding: 96px 24px; text-align: center; }
.empty b { color: var(--site-text); font-size: 18px; }

.page-settings, .insp-head { display: flex; flex-direction: column; gap: 18px; }
.insp-head { gap: 2px; }
.insp-head b { font-size: 17px; }
.page-settings .inp { font-size: 15px; height: 42px; }
.page-settings textarea.inp { height: auto; line-height: 1.5; padding: 10px 12px; resize: vertical; }
.page-settings label, .lbl { font-size: 14px; font-weight: 600; }
.check { align-items: center; display: flex; font-size: 14px; gap: 10px; }
.check input { accent-color: var(--quarry); height: 18px; width: 18px; }
.addr { color: var(--text-body); font-family: ui-monospace, monospace; font-size: 14px; }

@media (max-width: 1100px) {
    .body { grid-template-columns: 220px minmax(0, 1fr) 280px; }
    .seg { display: none; }
}

/* Phones: the page fills the screen; the panels slide up from a bar along the bottom */
@media (max-width: 800px) {
    .ed { height: auto; min-height: 100vh; padding-bottom: calc(68px + env(safe-area-inset-bottom)); }
    .ed.sheet-open { padding-bottom: calc(58vh + 72px); }
    .top { flex-wrap: wrap; gap: 6px 8px; padding: 8px 10px; position: sticky; top: 0; z-index: 40; }
    .title b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .top-actions { gap: 6px; margin: 0 -10px; overflow-x: auto; padding: 0 10px 2px; scrollbar-width: none; width: calc(100% + 20px); }
    .top-actions > * { flex: none; }
    .top-actions .btn { height: 40px; padding: 0 14px; }
    .top-actions .publish { margin-left: auto; }
    .ed-help { height: 40px; justify-content: center; width: 40px; }
    .ed-help :deep(.help-text) { clip: rect(0 0 0 0); height: 1px; overflow: hidden; position: absolute; width: 1px; }
    .body { display: block; }
    .left, .right { border: 0; border-radius: 16px 16px 0 0; bottom: calc(64px + env(safe-area-inset-bottom)); box-shadow: 0 -10px 32px rgb(20 24 33 / 24%); left: 0; max-height: 58vh; overflow-y: auto; overscroll-behavior: contain; position: fixed; right: 0; transform: translateY(calc(100% + 80px)); transition: transform .22s ease, visibility .22s; visibility: hidden; z-index: 60; }
    .left.open, .right.open { transform: none; visibility: visible; }
    .right { padding: 0 16px 24px; }
    .sheet-head { align-items: center; background: var(--white); border-bottom: 1px solid var(--line-soft); display: flex; gap: 12px; justify-content: space-between; margin: 0 -16px 16px; padding: 10px 16px; position: sticky; top: 0; z-index: 5; }
    .left .sheet-head { margin: 0; }
    .sheet-head b { font-size: 16px; }
    .sheet-head .btn { height: 40px; padding: 0 16px; }
    .left .tabs { display: none; }
    .canvas-wrap { padding: 8px; }
    .shared .tag { opacity: 1; }
    .blk-bar { left: 6px; top: 6px; }
    .blk-bar .ib { height: 40px; width: 40px; }
    .drag-handle { cursor: default; }
    .lib { min-height: 44px; }
    .grp summary { min-height: 44px; }
    .info { height: 32px; width: 32px; }
    .tree a { padding: 12px; }
    .dock { background: var(--white); border-top: 1px solid var(--line); bottom: 0; display: flex; gap: 2px; left: 0; padding: 6px 6px calc(6px + env(safe-area-inset-bottom)); position: fixed; right: 0; z-index: 70; }
    .dock button { align-items: center; background: none; border: 0; border-radius: var(--radius); color: var(--text-muted); cursor: pointer; display: flex; flex: 1; flex-direction: column; font-family: inherit; font-size: 12px; font-weight: 700; gap: 3px; justify-content: center; min-height: 52px; padding: 4px 2px; }
    .dock button.on { background: var(--mist); color: var(--quarry); }
}
.drag-handle { align-items: center; cursor: grab; display: inline-flex; gap: 8px; user-select: none; }
.drag-handle:active { cursor: grabbing; }
.blk-frame.is-dragging { opacity: .4; }
.blk-frame.drop-before::before, .blk-frame.drop-after::before { background: var(--lichen, #E8A33A); content: ''; height: 4px; left: 0; position: absolute; right: 0; z-index: 5; }
.blk-frame.drop-before::before { top: -2px; }
.blk-frame.drop-after::before { bottom: -2px; }
.lib[draggable="true"] { cursor: grab; }
.empty.drop-here { outline: 3px dashed var(--lichen, #E8A33A); }
</style>
