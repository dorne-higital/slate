<script setup lang="ts">
definePageMeta({ layout: 'cms', middleware: 'auth' })
const route = useRoute()
const siteId = String(route.params.siteId)
const siteRole = useSiteRole(siteId)
const fetcher = useRequestFetch()
const { me } = useMe()

const { data: allRows } = await useAsyncData(`pages-screen-${siteId}`, () => fetcher<PageListItem[]>(`/api/sites/${siteId}/pages`, { query: { projects: '1' } }))
// System pages (404…) get their own section; everything else is the tree
const pages = computed({
    get: () => (allRows.value ?? []).filter(p => p.kind !== 'system'),
    set: v => (allRows.value = [...v, ...systemRows.value])
})
const systemRows = computed(() => (allRows.value ?? []).filter(p => p.kind === 'system'))
const systemInfo = (p: PageListItem) => systemPageFor(p.path)
useHead({ title: 'Pages · Slate' })

type Filter = 'all' | 'published' | 'changed' | 'draft'
const filter = ref<Filter>('all')
const canEdit = computed(() => ROLE_RANK[siteRole.value] >= ROLE_RANK.editor)
const canAdmin = computed(() => ROLE_RANK[siteRole.value] >= ROLE_RANK.admin)

// The privacy policy Slate writes for the site (until they make their own page at /privacy)
const { data: privacy, refresh: refreshPrivacy } = useLazyFetch<{ mode: 'own' | 'auto' | 'off', pageId: string | null, url: string }>(`/api/sites/${siteId}/privacy`, { server: false })
const privacyBusy = ref(false)
const privacyError = ref('')
async function privacyAction(action: 'own' | 'off' | 'on') {
    privacyBusy.value = true
    privacyError.value = ''
    try {
        const r = await $fetch<{ pageId?: string }>(`/api/sites/${siteId}/privacy`, { method: 'POST', body: { action } })
        if (r.pageId) return navigateTo(`/sites/${siteId}/pages/${r.pageId}`)
        await refreshPrivacy()
    } catch (e) {
        privacyError.value = (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t change the privacy policy. Check your connection and try again.'
    } finally {
        privacyBusy.value = false
    }
}

const counts = computed(() => {
    const list = pages.value ?? []
    return {
        all: list.length,
        published: list.filter(p => p.status === 'published' && !p.hasUnpublishedChanges).length,
        changed: list.filter(p => p.hasUnpublishedChanges).length,
        draft: list.filter(p => p.status === 'draft').length
    }
})
const filters: { key: Filter, label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'published', label: 'Published' },
    { key: 'changed', label: 'Unpublished changes' },
    { key: 'draft', label: 'Drafts' }
]
const home = computed(() => pages.value?.find(p => p.path === '/'))

// ── Tree: children sit under their parent, collapsed until opened ──
const childrenOf = computed(() => {
    const map = new Map<string | null, PageListItem[]>()
    const ids = new Set((pages.value ?? []).map(p => p.id))
    for (const p of pages.value ?? []) {
        // A page whose parent is gone shows at the top level rather than vanishing
        const parent = p.parentId && ids.has(p.parentId) ? p.parentId : null
        if (!map.has(parent)) map.set(parent, [])
        map.get(parent)!.push(p)
    }
    return map
})
const expanded = ref(new Set<string>())
function toggle(id: string) {
    const next = new Set(expanded.value)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    expanded.value = next
}
const allOpen = computed(() => [...childrenOf.value.keys()].filter(Boolean).every(id => expanded.value.has(id!)))
const toggleAll = () => (expanded.value = allOpen.value ? new Set() : new Set([...childrenOf.value.keys()].filter(Boolean) as string[]))

interface Row { page: PageListItem, depth: number, kids: number }
const matchesFilter = (p: PageListItem) =>
    filter.value === 'all'
    || (filter.value === 'published' && p.status === 'published' && !p.hasUnpublishedChanges)
    || (filter.value === 'changed' && p.hasUnpublishedChanges)
    || (filter.value === 'draft' && p.status === 'draft')
// Sorting and searching (Home always first, whatever the sort)
const table = useDataTable(() => pages.value ?? [], {
    sorters: { title: p => p.title, path: p => p.path, status: p => (p.hasUnpublishedChanges ? 'changed' : p.status), updated: p => p.updatedAt, by: p => p.updatedByName },
    search: p => `${p.title} ${p.path}`,
    filter: () => filter.value === 'all' ? null : matchesFilter,
    pin: p => p.path === '/'
})
// Off the tree: searching, filtering or sorting by a column shows a flat list
const searching = computed(() => filter.value !== 'all' || !table.natural)
const depthOf = (p: PageListItem) => {
    const byId = new Map((pages.value ?? []).map(x => [x.id, x]))
    let d = 0
    let cur = p
    while (cur.parentId && byId.has(cur.parentId) && d < 20) {
        cur = byId.get(cur.parentId)!
        d++
    }
    return d
}
const allRowsShown = computed<Row[]>(() => {
    if (searching.value) return table.all.map(p => ({ page: p, depth: table.sortKey ? 0 : depthOf(p), kids: childrenOf.value.get(p.id)?.length ?? 0 }))
    const out: Row[] = []
    // Home first at the top level, then everything in its own order
    const kidsOf = (parent: string | null) => {
        const list = childrenOf.value.get(parent) ?? []
        return parent ? list : [...list.filter(p => p.path === '/'), ...list.filter(p => p.path !== '/')]
    }
    const walk = (parent: string | null, depth: number) => {
        for (const p of kidsOf(parent)) {
            const kids = childrenOf.value.get(p.id)?.length ?? 0
            out.push({ page: p, depth, kids })
            if (kids && expanded.value.has(p.id)) walk(p.id, depth + 1)
        }
    }
    walk(null, 0)
    return out
})
// Pages of rows, on whatever's showing (tree or flat)
const paged = useDataTable(() => allRowsShown.value, { pageSize: 50 })
const rows = computed(() => paged.rows)

// ── New page ──
const adding = ref(false)
const newTitle = ref('')
const newParent = ref<string | null>(null)
const creating = ref(false)
const createError = ref('')
const parentOptions = computed(() => {
    const out: { id: string, label: string }[] = []
    const walk = (parent: string | null, depth: number) => {
        for (const p of childrenOf.value.get(parent) ?? []) {
            if (p.path !== '/' && p.kind !== 'project') out.push({ id: p.id, label: `${'— '.repeat(depth)}${p.title}` })
            walk(p.id, depth + 1)
        }
    }
    walk(null, 0)
    return out
})
function startAdd(parentId: string | null = null) {
    adding.value = true
    newParent.value = parentId
    newTitle.value = ''
    createError.value = ''
    nextTick(() => document.getElementById('np-title')?.focus())
}
async function createPage() {
    creating.value = true
    createError.value = ''
    try {
        const page = await $fetch<{ id: string }>(`/api/sites/${siteId}/pages`, { method: 'POST', body: { title: newTitle.value, parentId: newParent.value } })
        await navigateTo(`/sites/${siteId}/pages/${page.id}`)
    } catch (err) {
        createError.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t create the page. Please try again.'
    } finally {
        creating.value = false
    }
}

// ── Row actions: duplicate (asks for a new title first) and delete (asks first) ──
const dialog = ref<{ kind: 'duplicate' | 'delete', page: PageListItem } | null>(null)
const dupTitle = ref('')
const dupParent = ref<string | null>(null)
const dialogBusy = ref(false)
const dialogError = ref('')
function openDialog(kind: 'duplicate' | 'delete', page: PageListItem) {
    dialog.value = { kind, page }
    dialogError.value = ''
    if (kind === 'duplicate') {
        dupTitle.value = `${page.title} copy`
        dupParent.value = page.path === '/' ? null : page.parentId
        nextTick(() => (document.getElementById('dup-title') as HTMLInputElement | null)?.select())
    } else {
        nextTick(() => document.getElementById('del-keep')?.focus())
    }
}
async function runDialog() {
    const d = dialog.value
    if (!d) return
    dialogBusy.value = true
    dialogError.value = ''
    try {
        if (d.kind === 'duplicate') {
            const page = await $fetch<{ id: string }>(`/api/sites/${siteId}/pages/${d.page.id}/duplicate`, { method: 'POST', body: { title: dupTitle.value, parentId: dupParent.value } })
            await navigateTo(`/sites/${siteId}/pages/${page.id}`)
        } else {
            await $fetch(`/api/sites/${siteId}/pages/${d.page.id}`, { method: 'DELETE' })
            allRows.value = (allRows.value ?? []).filter(p => p.id !== d.page.id)
            dialog.value = null
        }
    } catch (err) {
        dialogError.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? `Couldn’t ${d.kind} the page. Check your connection and try again.`
    } finally {
        dialogBusy.value = false
    }
}

// ── Drag to reorder among siblings (same parent). Not while filtering. ──
const canReorder = computed(() => !searching.value && canEdit.value && paged.pageCount === 1)
const dragId = ref<string | null>(null)
const dropTarget = ref<{ id: string, after: boolean } | null>(null)
const orderError = ref('')
function onDragOver(e: DragEvent, p: PageListItem) {
    const from = pages.value?.find(x => x.id === dragId.value)
    if (!from || from.id === p.id || p.path === '/' || from.parentId !== p.parentId || from.kind === 'project' || p.kind === 'project') {
        dropTarget.value = null
        return
    }
    e.preventDefault()
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    dropTarget.value = { id: p.id, after: e.clientY > rect.top + rect.height / 2 }
}
async function onDrop() {
    const target = dropTarget.value
    const fromId = dragId.value
    dragId.value = null
    dropTarget.value = null
    if (!target || !fromId || !pages.value) return
    const before = pages.value
    const list = before.filter(p => p.id !== fromId)
    const at = list.findIndex(p => p.id === target.id) + (target.after ? 1 : 0)
    list.splice(at, 0, before.find(p => p.id === fromId)!)
    pages.value = list
    orderError.value = ''
    try {
        await $fetch(`/api/sites/${siteId}/pages/order`, { method: 'POST', body: { ids: list.filter(p => p.kind !== 'project').map(p => p.id) } })
    } catch (err) {
        pages.value = before
        orderError.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t save the new order. Please try again.'
    }
}
</script>

<template>
    <div class="page">
        <div class="head">
            <h1>Pages</h1>
            <div class="head-actions">
                <NuxtLink v-if="home" class="btn btn-ghost" :to="`/sites/${siteId}/pages/${home.id}`">Open the editor</NuxtLink>
                <button v-if="canEdit && !adding" class="btn btn-dark" type="button" @click="startAdd()">New page</button>
            </div>
        </div>

        <form v-if="adding" class="panel add" @submit.prevent="createPage">
            <h2>New page</h2>
            <p v-if="createError" class="error-box" role="alert">{{ createError }}</p>
            <div class="add-row">
                <div class="field grow"><label for="np-title">Page title</label><input id="np-title" v-model="newTitle" class="inp" type="text" maxlength="120" placeholder="e.g. Upholstery" required></div>
                <div class="field">
                    <label for="np-parent">Put it under</label>
                    <select id="np-parent" v-model="newParent" class="inp">
                        <option :value="null">Nothing (a main page)</option>
                        <option v-for="o in parentOptions" :key="o.id" :value="o.id">{{ o.label }}</option>
                    </select>
                </div>
            </div>
            <div class="row">
                <button class="btn btn-dark" type="submit" :disabled="creating">{{ creating ? 'Creating…' : 'Create and open' }}</button>
                <button class="btn btn-plain" type="button" @click="adding = false">Cancel</button>
                <span class="muted small-note">It starts as a draft, so visitors won’t see it until you publish.</span>
            </div>
        </form>

        <div class="tools">
            <div class="seg" role="group" aria-label="Filter pages">
                <button v-for="f in filters" :key="f.key" type="button" :class="{ on: filter === f.key }" :aria-pressed="filter === f.key" @click="filter = f.key">
                    {{ f.label }} {{ counts[f.key] }}
                </button>
            </div>
            <label class="search">
                <span class="visually-hidden">Search pages</span>
                <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="8" cy="8" r="5" fill="none" stroke="#555C6E" stroke-width="1.6" /><path d="M12 12l4 4" stroke="#555C6E" stroke-width="1.6" stroke-linecap="round" /></svg>
                <input v-model="table.q" class="inp" type="search" placeholder="Search pages">
            </label>
        </div>

        <p v-if="orderError" class="error-box" role="alert">{{ orderError }}</p>
        <div v-if="table.sortKey" class="list-tools">
            <span class="muted">Sorted by a column, so pages show in a flat list. Home stays first.</span>
            <button class="btn btn-plain btn-sm" type="button" @click="table.sortKey = null">Back to page order</button>
        </div>
        <div v-else-if="!searching" class="list-tools">
            <span v-if="canReorder" class="muted drag-hint">Drag pages by the handle to change their order. Your automatic menu follows it.</span><span v-if="canReorder" class="muted touch-hint">To change the order of pages, use a computer. Your automatic menu follows it.</span>
            <button v-if="childrenOf.size > 1" class="btn btn-plain btn-sm" type="button" @click="toggleAll">{{ allOpen ? 'Collapse all' : 'Expand all' }}</button>
        </div>

        <section class="panel scroll" aria-label="All pages">
            <table class="tbl">
                <thead><tr><SortTh :table="table" col="title" label="Page" /><SortTh :table="table" col="status" label="Status" class="hide-sm" /><SortTh :table="table" col="updated" label="Last edited" class="hide-sm" /><SortTh :table="table" col="by" label="By" class="hide-sm" /><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
                <tbody>
                    <tr
                        v-for="r in rows"
                        :key="r.page.id"
                        :class="{ dragging: dragId === r.page.id, 'drop-before': dropTarget?.id === r.page.id && !dropTarget.after, 'drop-after': dropTarget?.id === r.page.id && dropTarget.after, child: r.depth > 0 }"
                        @dragover="onDragOver($event, r.page)"
                        @drop.prevent="onDrop"
                    >
                        <td>
                            <span class="pg" :style="{ paddingLeft: `${r.depth * 28}px` }">
                                <span
                                    v-if="canReorder && r.page.path !== '/' && r.page.kind !== 'project'"
                                    class="handle"
                                    draggable="true"
                                    title="Drag to reorder"
                                    aria-hidden="true"
                                    @dragstart="dragId = r.page.id; $event.dataTransfer?.setData('text/plain', r.page.id)"
                                    @dragend="dragId = null; dropTarget = null"
                                >⠿</span>
                                <span v-else-if="canReorder" class="handle-space" aria-hidden="true" />
                                <button
                                    v-if="r.kids && !searching"
                                    class="caret"
                                    :class="{ open: expanded.has(r.page.id) }"
                                    type="button"
                                    :aria-expanded="expanded.has(r.page.id)"
                                    :aria-label="`${expanded.has(r.page.id) ? 'Hide' : 'Show'} ${r.kids} ${r.kids === 1 ? 'page' : 'pages'} under ${r.page.title}`"
                                    @click="toggle(r.page.id)"
                                >
                                    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
                                </button>
                                <span v-else class="caret-space" aria-hidden="true" />
                                <span class="pg-text">
                                    <span class="rl-row"><NuxtLink class="rl" :to="`/sites/${siteId}/pages/${r.page.id}`">{{ r.page.title }}</NuxtLink><NuxtLink v-if="r.page.kind === 'project'" class="kind" :to="`/sites/${siteId}/projects`" title="Cover, category and order are on the Projects screen">Project</NuxtLink></span>
                                    <span class="muted">{{ r.page.path }}<template v-if="r.kids && !expanded.has(r.page.id) && !searching"> · {{ r.kids }} {{ r.kids === 1 ? 'page' : 'pages' }} inside</template></span>
                                    <span class="show-sm"><StatusPill :status="r.page.status" :changed="r.page.hasUnpublishedChanges" /></span>
                                </span>
                            </span>
                        </td>
                        <td class="hide-sm"><StatusPill :status="r.page.status" :changed="r.page.hasUnpublishedChanges" /></td>
                        <td class="muted hide-sm">{{ formatWhen(r.page.updatedAt) }}</td>
                        <td class="muted hide-sm">{{ r.page.updatedByName?.split(' ')[0] ?? '' }}</td>
                        <td class="end">
                            <span v-if="canEdit" class="acts">
                                <NuxtLink class="act act-edit" :to="`/sites/${siteId}/pages/${r.page.id}`" :aria-label="`Edit ${r.page.title}`" data-tip="Edit"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg></NuxtLink>
                                <button v-if="r.page.path !== '/' && r.page.kind !== 'project'" class="act" type="button" :aria-label="`Add a page under ${r.page.title}`" data-tip="Add a page inside" @click="startAdd(r.page.id)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>
                                <button v-if="r.page.kind === 'page'" class="act" type="button" :aria-label="`Duplicate ${r.page.title}`" data-tip="Duplicate" @click="openDialog('duplicate', r.page)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg></button>
                                <button v-if="r.page.path !== '/'" class="act danger" type="button" :aria-label="`Delete ${r.page.title}`" data-tip="Delete" @click="openDialog('delete', r.page)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg></button>
                            </span>
                        </td>
                    </tr>
                    <tr v-if="!rows.length"><td colspan="5" class="muted">No pages match.</td></tr>
                </tbody>
            </table>
            <TablePager :table="paged" noun="pages" />
        </section>

        <div v-if="dialog" class="dlg-back" @click.self="dialog = null" @keydown.esc="dialog = null">
            <form class="panel dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-h" @submit.prevent="runDialog">
                <template v-if="dialog.kind === 'duplicate'">
                    <h2 id="dlg-h">Duplicate “{{ dialog.page.title }}”</h2>
                    <p class="muted">The copy starts as a draft with the same content, so visitors won’t see it until you publish.</p>
                    <div class="field"><label for="dup-title">New page title</label><input id="dup-title" v-model="dupTitle" class="inp" type="text" maxlength="120" required></div>
                    <div class="field">
                        <label for="dup-parent">Put it under</label>
                        <select id="dup-parent" v-model="dupParent" class="inp">
                            <option :value="null">Nothing (a main page)</option>
                            <option v-for="o in parentOptions" :key="o.id" :value="o.id">{{ o.label }}</option>
                        </select>
                    </div>
                </template>
                <template v-else>
                    <h2 id="dlg-h">Delete “{{ dialog.page.title }}”?</h2>
                    <p class="muted">It goes from your site straight away, and this can’t be undone. Links to {{ dialog.page.path }} will show “Page not found” unless you add a redirect.</p>
                </template>
                <p v-if="dialogError" class="error-box" role="alert">{{ dialogError }}</p>
                <div class="row">
                    <button v-if="dialog.kind === 'duplicate'" class="btn btn-dark" type="submit" :disabled="dialogBusy">{{ dialogBusy ? 'Duplicating…' : 'Duplicate and open' }}</button>
                    <button v-else class="btn del-btn" type="submit" :disabled="dialogBusy">{{ dialogBusy ? 'Deleting…' : 'Delete page' }}</button>
                    <button id="del-keep" class="btn btn-plain" type="button" @click="dialog = null">{{ dialog.kind === 'delete' ? 'Keep it' : 'Cancel' }}</button>
                </div>
            </form>
        </div>

        <section v-if="privacy && privacy.mode !== 'own'" class="panel sys" aria-labelledby="pp-h">
            <ul class="sys-list first">
                <li>
                    <span class="lock" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z" /></svg></span>
                    <span class="sys-text">
                        <b id="pp-h">Privacy policy</b>
                        <span v-if="privacy.mode === 'auto'" class="muted">Written by Slate from your business details, forms and integrations, and kept up to date as they change. Linked at the bottom of every page.</span>
                        <span v-else class="muted">Switched off. UK law expects one if your site collects details through forms or analytics.</span>
                        <span v-if="privacyError" class="err" role="alert">{{ privacyError }}</span>
                    </span>
                    <template v-if="privacy.mode === 'auto'">
                        <a class="btn btn-ghost btn-sm" :href="privacy.url" target="_blank" rel="noopener">View</a>
                        <button v-if="canEdit" class="btn btn-ghost btn-sm" type="button" :disabled="privacyBusy" @click="privacyAction('own')">Make it my own</button>
                        <button v-if="canAdmin" class="btn btn-plain btn-sm" type="button" :disabled="privacyBusy" @click="privacyAction('off')">Turn off</button>
                    </template>
                    <button v-else-if="canAdmin" class="btn btn-ghost btn-sm" type="button" :disabled="privacyBusy" @click="privacyAction('on')">Turn on</button>
                </li>
            </ul>
        </section>

        <section v-if="systemRows.length" class="panel sys" aria-labelledby="sys-h">
            <div class="sys-head">
                <h2 id="sys-h">System pages</h2>
                <span class="muted">Every site has these. Change what they say; they can’t be deleted or moved.</span>
            </div>
            <ul class="sys-list">
                <li v-for="p in systemRows" :key="p.id">
                    <span class="lock" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg></span>
                    <span class="sys-text">
                        <NuxtLink class="rl" :to="`/sites/${siteId}/pages/${p.id}`">{{ p.title }}</NuxtLink>
                        <span class="muted">{{ systemInfo(p)?.desc }}</span>
                    </span>
                    <StatusPill :status="p.status" :changed="p.hasUnpublishedChanges" />
                    <NuxtLink v-if="canEdit" class="btn btn-ghost btn-sm" :to="`/sites/${siteId}/pages/${p.id}`">Edit</NuxtLink>
                </li>
            </ul>
        </section>
    </div>
</template>

<style scoped>
.page { display: flex; flex-direction: column; gap: 24px; }
.head { align-items: center; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; }
.head-actions { display: flex; flex-wrap: wrap; gap: 8px; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
h2 { font-size: 18px; margin: 0; }
.sys { display: flex; flex-direction: column; }
.sys-head { display: flex; flex-direction: column; gap: 4px; padding: 16px 20px 12px; }
.sys-list { list-style: none; margin: 0; padding: 0; }
.sys-list.first li { border-top: 0; }
.sys .err { color: var(--danger, #b42318); font-size: 13px; }
.sys-list li { align-items: center; border-top: 1px solid var(--line-soft); display: flex; flex-wrap: wrap; gap: 12px 16px; padding: 14px 20px; }
.lock { align-items: center; background: var(--mist); border-radius: 8px; color: var(--text-muted); display: flex; height: 30px; justify-content: center; width: 30px; }
.sys-text { display: flex; flex: 1 1 260px; flex-direction: column; gap: 2px; }
.rl-row { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.kind { background: var(--mist); border-radius: 999px; color: var(--text-muted); font-size: 11.5px; font-weight: 700; padding: 2px 8px; text-decoration: none; }
.kind:hover { background: var(--line); color: var(--quarry); }
.add { display: flex; flex-direction: column; gap: 14px; padding: 20px; }
.add-row { align-items: flex-end; display: flex; flex-wrap: wrap; gap: 12px; }
.grow { flex: 1 1 260px; }
.add .inp { font-size: 15px; height: 42px; }
.row { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.small-note { font-size: 13px; }
.tools { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; }

.seg { background: var(--mist); border-radius: var(--radius-lg); display: inline-flex; flex-wrap: wrap; gap: 2px; padding: 3px; }
.seg button { background: transparent; border: 0; border-radius: var(--radius); color: var(--text-body); cursor: pointer; font-family: inherit; font-size: 14px; font-weight: 600; height: 34px; padding: 0 12px; }
.seg button.on { background: var(--white); box-shadow: 0 1px 2px rgb(46 52 69 / 15%); color: var(--quarry); }

.search { flex: 1 1 240px; max-width: 360px; position: relative; }
.search svg { left: 12px; position: absolute; top: 15px; }
.search .inp { height: 48px; padding-left: 38px; }

.list-tools { align-items: center; display: flex; flex-wrap: wrap; font-size: 13px; gap: 12px; justify-content: space-between; margin: -12px 0; }
.scroll { overflow-x: auto; }
.pg { align-items: center; display: flex; gap: 6px; }
.pg-text { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.rl { color: var(--quarry); font-weight: 600; text-decoration: none; }
.rl:hover { text-decoration: underline; }
tr.child td:first-child { background: linear-gradient(90deg, #fafbfc, transparent 60%); }
.caret, .caret-space { flex: none; height: 26px; width: 26px; }
.caret { align-items: center; background: none; border: 0; border-radius: var(--radius); color: var(--text-muted); cursor: pointer; display: inline-flex; justify-content: center; padding: 0; }
.caret:hover { background: var(--mist); color: var(--quarry); }
.caret svg { transition: transform .15s; }
.caret.open svg { transform: rotate(90deg); }
.handle, .handle-space { flex: none; width: 14px; }
.handle { color: var(--text-muted); cursor: grab; font-size: 16px; line-height: 1; user-select: none; }
.handle:active { cursor: grabbing; }
.end { text-align: right; white-space: nowrap; }
.acts { display: inline-flex; gap: 2px; opacity: 0; transition: opacity .12s; }
tr:hover .acts, .acts:focus-within { opacity: 1; }
.act { align-items: center; background: none; border: 0; border-radius: var(--radius); color: var(--text-muted); cursor: pointer; display: inline-flex; height: 32px; justify-content: center; padding: 0; position: relative; width: 32px; }
.act:hover, .act:focus-visible { background: var(--mist); color: var(--quarry); }
.act.danger:hover, .act.danger:focus-visible { background: #fdecea; color: var(--danger); }
.act:hover::after, .act:focus-visible::after { background: var(--quarry); border-radius: 6px; bottom: calc(100% + 6px); color: #fff; content: attr(data-tip); font-size: 12px; font-weight: 600; padding: 4px 8px; pointer-events: none; position: absolute; right: 0; white-space: nowrap; z-index: 5; }
.dlg-back { align-items: center; background: rgb(20 24 33 / 45%); display: flex; inset: 0; justify-content: center; padding: 16px; position: fixed; z-index: 60; }
.dlg { display: flex; flex-direction: column; gap: 14px; max-width: 460px; padding: 22px; width: 100%; }
.dlg p { margin: 0; }
.del-btn { background: var(--danger); color: var(--white); }
.del-btn:hover { filter: brightness(.92); }
.dlg .inp { font-size: 15px; height: 42px; }
tr.dragging td { opacity: .45; }
tr.drop-before td { box-shadow: inset 0 3px 0 var(--quarry); }
tr.drop-after td { box-shadow: inset 0 -3px 0 var(--quarry); }
.touch-hint { display: none; }
/* Narrow screens: the page name opens the editor, so the pencil goes to make room */
@media (max-width: 640px) { .acts { opacity: 1; } .act-edit { display: none; } }
@media (hover: none) {
    .acts { opacity: 1; }
    .act { height: 40px; width: 40px; }
    .handle { visibility: hidden; }
    .drag-hint { display: none; }
    .touch-hint { display: inline; }
}
</style>
