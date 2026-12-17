<script setup lang="ts">
// Reviews of Slate from clients (Review Slate in the CMS): copy them onto your own sites, mark which you've used,
// and see when someone edits one you've used.
definePageMeta({ middleware: 'auth' })
const { me } = useMe()
if (me.value && !me.value.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
useHead({ title: 'Reviews · Slate admin' })

interface Row {
    id: string
    rating: number
    text: string
    status: 'new' | 'used' | 'hidden'
    changed: boolean
    usedText: string | null
    usedRating: number | null
    usedAt: string | null
    createdAt: string
    updatedAt: string
    email: string
    shownAs: string
    site: { name: string, address: string } | null
    showLink: boolean
}
const { data: rows, refresh } = await useFetch<Row[]>('/api/admin/reviews', { default: () => [] })

const tab = ref<'all' | 'new' | 'used' | 'hidden'>('all')
const tabs = computed(() => [
    { key: 'all' as const, label: 'All', n: rows.value.filter(r => r.status !== 'hidden').length },
    { key: 'new' as const, label: 'New', n: rows.value.filter(r => r.status === 'new').length },
    { key: 'used' as const, label: 'Used', n: rows.value.filter(r => r.status === 'used').length },
    { key: 'hidden' as const, label: 'Hidden', n: rows.value.filter(r => r.status === 'hidden').length }
])
const shown = computed(() => rows.value.filter(r => tab.value === 'all' ? r.status !== 'hidden' : r.status === tab.value))

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n)
const when = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

// Copy: the quote, then the name (and their site, if they said it could be linked)
const copied = ref('')
async function copy(r: Row) {
    const by = r.showLink && r.site ? `${r.shownAs} (${r.site.address})` : r.shownAs
    try {
        await navigator.clipboard.writeText(`“${r.text}”\n— ${by}`)
        copied.value = r.id
        setTimeout(() => { if (copied.value === r.id) copied.value = '' }, 2000)
    } catch {
        // Clipboard blocked: the words are on screen to select
    }
}
// Add one a client gave you elsewhere (a message, Facebook, Google): saved as that site owner's own review
const adding = ref(false)
const add = reactive({ siteId: '', rating: 5, text: '', nameStyle: 'full' as ReviewNameStyle, showLink: true, permission: false, error: '', saving: false, done: '' })
const { data: sites } = useAsyncData('admin-review-sites', () => $fetch<{ sites: { id: string, name: string, deletedAt: string | null, isGuides: boolean }[] }>('/api/admin/sites').then(r => r.sites.filter(s => !s.deletedAt && !s.isGuides).sort((a, b) => a.name.localeCompare(b.name))), { server: false, lazy: true, default: () => [] })
function openAdd() {
    Object.assign(add, { siteId: '', rating: 5, text: '', nameStyle: 'full', showLink: true, permission: false, error: '', saving: false, done: '' })
    adding.value = true
}
async function saveAdd() {
    add.saving = true
    add.error = ''
    try {
        const r = await $fetch<{ name: string }>('/api/admin/reviews', { method: 'POST', body: { siteId: add.siteId, rating: add.rating, text: add.text, nameStyle: add.nameStyle, showLink: add.showLink, permission: add.permission } })
        add.done = r.name
        await refresh()
    } catch (e) {
        add.error = (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'That didn’t save. Try again in a moment.'
    } finally {
        add.saving = false
    }
}
function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') adding.value = false
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

const busy = ref('')
async function setStatus(r: Row, status: Row['status']) {
    busy.value = r.id
    try {
        await $fetch(`/api/admin/reviews/${r.id}`, { method: 'PATCH', body: { status } })
        await refresh()
    } finally {
        busy.value = ''
    }
}
</script>

<template>
    <div class="admin">
        <AdminHeader />
        <main class="wrap">
            <div class="head">
                <h1>Reviews</h1>
                <p class="muted">What clients say about Slate, from Review Slate in the CMS. Everyone here ticked that Slate can show their review. Copy one onto your site, then mark it as used: if they edit it later, it’s flagged here with the wording you used.</p>
            </div>

            <div class="bar">
            <div class="seg" role="tablist" aria-label="Show">
                <button v-for="t in tabs" :key="t.key" type="button" role="tab" :aria-selected="tab === t.key" :class="{ on: tab === t.key }" @click="tab = t.key">{{ t.label }}<small>{{ t.n }}</small></button>
            </div>
            <button type="button" class="btn btn-dark btn-sm" @click="openAdd">Add one they gave you</button>
            </div>

            <p v-if="!shown.length" class="panel empty muted">{{ rows.length ? 'Nothing here.' : 'No reviews yet. Clients are asked 14 days after their site becomes theirs, and can leave one any time from Review Slate.' }}</p>

            <ul v-else class="cards">
                <li v-for="r in shown" :key="r.id" class="panel card" :class="{ flagged: r.changed }">
                    <div class="top">
                        <span class="stars" :aria-label="`${r.rating} out of 5 stars`">{{ stars(r.rating) }}</span>
                        <span class="tag" :class="r.status">{{ r.changed ? 'Changed since you used it' : r.status === 'new' ? 'New' : r.status === 'used' ? 'Used' : 'Hidden' }}</span>
                    </div>
                    <blockquote class="quote">{{ r.text }}</blockquote>
                    <p class="by"><b>{{ r.shownAs }}</b><template v-if="r.site"> · <a v-if="r.showLink" :href="r.site.address" target="_blank" rel="noopener">{{ r.site.name }}</a><span v-else class="muted">{{ r.site.name }} (no link)</span></template></p>
                    <details v-if="r.changed" class="old">
                        <summary>The wording you used ({{ r.usedRating }} stars, {{ r.usedAt ? when(r.usedAt) : '' }})</summary>
                        <p>{{ r.usedText }}</p>
                    </details>
                    <p class="meta muted">{{ r.email }} · {{ r.updatedAt !== r.createdAt ? `edited ${when(r.updatedAt)}` : when(r.createdAt) }}</p>
                    <div class="btns">
                        <button type="button" class="btn btn-dark btn-sm" @click="copy(r)">{{ copied === r.id ? 'Copied' : 'Copy' }}</button>
                        <button v-if="r.status !== 'used' || r.changed" type="button" class="btn btn-ghost btn-sm" :disabled="busy === r.id" @click="setStatus(r, 'used')">{{ r.changed ? 'Mark the new wording as used' : 'Mark as used' }}</button>
                        <button v-if="r.status !== 'hidden'" type="button" class="btn btn-ghost btn-sm" :disabled="busy === r.id" @click="setStatus(r, 'hidden')">Hide</button>
                        <button v-else type="button" class="btn btn-ghost btn-sm" :disabled="busy === r.id" @click="setStatus(r, 'new')">Unhide</button>
                    </div>
                </li>
            </ul>
        </main>

        <div v-if="adding" class="back" @click.self="adding = false">
            <form class="dlg panel" role="dialog" aria-modal="true" aria-labelledby="add-h" @submit.prevent="saveAdd">
                <template v-if="!add.done">
                    <h2 id="add-h">Add a review they gave you</h2>
                    <p class="muted">For a review a client already gave you, by message, on Facebook or on Google. It’s saved as the site owner’s own review, so it shows on their Review Slate page for them to edit, and they won’t be asked again.</p>
                    <label class="fld">Site
                        <select v-model="add.siteId" class="inp" required>
                            <option value="" disabled>Choose a site</option>
                            <option v-for="s in sites" :key="s.id" :value="s.id">{{ s.name }}</option>
                        </select>
                    </label>
                    <label class="fld">Stars
                        <select v-model.number="add.rating" class="inp">
                            <option v-for="n in [5, 4, 3, 2, 1]" :key="n" :value="n">{{ stars(n) }} ({{ n }})</option>
                        </select>
                    </label>
                    <label class="fld">What they said
                        <textarea v-model="add.text" class="inp area" maxlength="1000" rows="5" required />
                    </label>
                    <label class="fld">Name them as
                        <select v-model="add.nameStyle" class="inp">
                            <option v-for="o in REVIEW_NAME_STYLES" :key="o.value" :value="o.value">{{ o.label.replace('My', 'Their') }}</option>
                        </select>
                    </label>
                    <label class="check"><input v-model="add.showLink" type="checkbox"> Link to their site</label>
                    <label class="check"><input v-model="add.permission" type="checkbox"> They’re happy for Slate to show this review</label>
                    <p v-if="add.error" class="err" role="alert">{{ add.error }}</p>
                    <div class="dlg-btns">
                        <button type="button" class="btn btn-ghost" @click="adding = false">Cancel</button>
                        <button type="submit" class="btn btn-dark" :disabled="add.saving">Add review</button>
                    </div>
                </template>
                <template v-else>
                    <h2 id="add-h">Added</h2>
                    <p>It’s saved as {{ add.done }}’s review. They’ll see it on their Review Slate page and can change it there.</p>
                    <div class="dlg-btns"><button type="button" class="btn btn-dark" @click="adding = false">Done</button></div>
                </template>
            </form>
        </div>
    </div>
</template>

<style scoped>
.admin { background: var(--paper); min-height: 100vh; }
.wrap { display: flex; flex-direction: column; gap: 20px; margin: 0 auto; max-width: 1200px; padding: 28px 40px 60px; }
@media (max-width: 600px) { .wrap { padding-left: 16px; padding-right: 16px; } }
h1 { font-size: 28px; margin: 0 0 4px; }
.muted { color: var(--text-muted); }
.head p { margin: 0; max-width: 80ch; }
.panel { background: var(--white); border-radius: var(--radius-lg); box-shadow: 0 0 0 1px var(--line); }
.empty { margin: 0; padding: 24px; }
.bar { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; }
.seg { align-self: flex-start; background: var(--white); border-radius: var(--radius); box-shadow: inset 0 0 0 1px var(--line); display: flex; flex-wrap: wrap; padding: 3px; }
.seg button { background: none; border: 0; border-radius: 6px; color: var(--text-body); cursor: pointer; font: inherit; font-size: 14px; font-weight: 600; padding: 6px 12px; }
.seg button small { color: var(--text-muted); font-weight: 700; margin-left: 4px; }
.seg button.on { background: var(--quarry); color: var(--white); }
.seg button.on small { color: var(--lichen); }
.cards { display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); list-style: none; margin: 0; padding: 0; }
.card { display: flex; flex-direction: column; gap: 12px; padding: 20px; }
.card.flagged { box-shadow: 0 0 0 2px #e8a33a; }
.top { align-items: center; display: flex; gap: 10px; justify-content: space-between; }
.stars { color: #e8a33a; font-size: 18px; letter-spacing: 2px; }
.tag { background: var(--mist); border-radius: 999px; font-size: 12px; font-weight: 700; padding: 3px 9px; }
.tag.new { background: #e8eefb; color: #24438f; }
.tag.used { background: #e8f3ec; color: var(--ok-text); }
.flagged .tag { background: #fdf0dc; color: #8a5300; }
.quote { font-size: 16px; line-height: 1.55; margin: 0; white-space: pre-wrap; }
.by { font-size: 14px; margin: 0; }
.by a { color: var(--heather); }
.old { background: var(--paper); border-radius: var(--radius); font-size: 14px; padding: 10px 12px; }
.old summary { cursor: pointer; font-weight: 600; }
.old p { margin: 8px 0 0; white-space: pre-wrap; }
.meta { font-size: 13px; margin: 0; overflow-wrap: anywhere; }
.back { align-items: center; background: rgb(20 24 33 / 45%); display: flex; inset: 0; justify-content: center; padding: 16px; position: fixed; z-index: 50; }
.dlg { border-radius: 14px; display: flex; flex-direction: column; gap: 14px; max-height: 90vh; max-width: 520px; overflow: auto; padding: 22px 24px 24px; width: 100%; }
.dlg h2 { font-size: 20px; margin: 0; }
.dlg p { margin: 0; }
.fld { display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 600; }
.fld .inp { font-weight: 400; min-height: 42px; }
.area { height: auto; line-height: 1.5; min-height: 120px; padding: 10px 12px; resize: vertical; }
.check { align-items: center; display: flex; font-size: 14px; gap: 8px; }
.err { color: var(--danger); font-size: 14px; }
.dlg-btns { display: flex; gap: 8px; justify-content: flex-end; margin-top: 4px; }
.btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: auto; }
</style>
