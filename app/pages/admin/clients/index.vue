<script setup lang="ts">
// Admin › Clients › Sites: the one list of every site. What its client pays and uses, its status, and the site actions
// (hand over, delete, restore). Platform admins only.
definePageMeta({ middleware: 'auth' })
const { me } = useMe()
if (me.value && !me.value.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
useHead({ title: 'Clients · Slate admin' })
const fetcher = useRequestFetch()

type Status = 'paying' | 'trial' | 'waiting' | 'cancelling' | 'paused' | 'free' | 'slate'
interface Row { siteId: string, name: string, address: string, client: { name: string, email: string } | null, agreed: AgreedPlan | null, status: Status, pages: { used: number, limit: number }, storageBytes: number, included: Included, ownIncluded: boolean }
interface Totals { paying: number, monthlyPence: number, trial: number, free: number, needsYou: number }
interface Cancellation { id: string, siteId: string | null, siteName: string | null, name: string, reasonLabel: string, comment: string | null, keptBy: string | null, endsAt: string | null, undoneAt: string | null }
interface Attention { trials: { siteId: string, siteName: string, name: string, trialEndsAt: string }[], cancellations: Cancellation[] }

// Each site's stage, age and who it belongs to come from the sites list; deleted sites are only there
interface AdminSite { id: string, name: string, address: string, ownerName: string | null, ownerEmail: string | null, pageCount: number, createdAt: string, deletedAt: string | null, isGuides?: boolean, mine: boolean, personal?: boolean, stage: SiteStage, billing: { status: BillingStatus, plan: string | null } }
const [{ data, refresh: refreshClients }, { data: sites, refresh: refreshSites }, { data: attention }, { data: defaults }] = await Promise.all([
    useAsyncData('admin-clients', () => fetcher<{ totals: Totals, rows: Row[] }>('/api/admin/clients')),
    useAsyncData('admin-sites', () => fetcher<{ sites: AdminSite[] }>('/api/admin/sites')),
    useAsyncData('admin-billing-attention', () => fetcher<Attention>('/api/admin/billing/attention')),
    useAsyncData('admin-client-defaults', () => fetcher<{ included: Included }>('/api/admin/clients/defaults'))
])
const date = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''
const statusName: Record<Status | 'deleted', string> = { paying: 'Paying', trial: 'On trial', waiting: 'Waiting for card', cancelling: 'Cancelling', paused: 'Paused', free: 'Free', slate: 'Slate’s own', deleted: 'Deleted' }
// A client row with its site's details, or a deleted site (no agreement, nothing to use)
type Listed = Omit<Row, 'status'> & { status: Status | 'deleted', site: AdminSite | null, stage: SiteStage, createdAt: string, pageCount: number, billing: AdminSite['billing'] }
const listed = computed<Listed[]>(() => {
    const byId = new Map((sites.value?.sites ?? []).map(x => [x.id, x]))
    const live: Listed[] = (data.value?.rows ?? []).map((r) => {
        const site = byId.get(r.siteId) ?? null
        return { ...r, site, stage: site?.stage ?? 'live', createdAt: site?.createdAt ?? '', pageCount: r.pages.used, billing: site?.billing ?? { status: 'comped', plan: null } }
    })
    const gone: Listed[] = (sites.value?.sites ?? []).filter(x => x.deletedAt).map(x => ({
        siteId: x.id, name: x.name, address: x.address, client: x.ownerEmail ? { name: x.ownerName ?? x.ownerEmail, email: x.ownerEmail } : null,
        agreed: null, status: 'deleted', pages: { used: x.pageCount, limit: 0 }, storageBytes: 0, included: DEFAULT_INCLUDED, ownIncluded: false,
        site: x, stage: x.stage, createdAt: x.createdAt, pageCount: x.pageCount, billing: x.billing
    }))
    return [...live, ...gone]
})
const price = (r: Pick<Row, 'agreed'>) => !r.agreed ? '' : r.agreed.free ? 'Free' : `${formatPence(r.agreed.amount)}/${r.agreed.interval === 'year' ? 'yr' : 'mo'}`
const how = (r: Pick<Row, 'agreed'>) => !r.agreed || r.agreed.free ? '' : r.agreed.collection === 'invoice' ? 'Invoice' : 'Card'
const short = (i: Included) => [
    `${i.formsPerSite} forms`,
    i.peoplePerSite === 1 ? 'just them' : `${i.peoplePerSite} people`,
    `${i.storageGB} GB`,
    ...(i.sites > 1 ? [`${i.sites} sites`] : []),
    ...(i.blog ? ['blog'] : []),
    ...(i.foodMenus ? ['menus'] : []),
    ...(i.integrations === 'basic' ? ['basic integrations'] : [])
].join(' · ')
const full = (r: Pick<Row, 'pages'> & { status: string }) => r.status !== 'slate' && r.status !== 'deleted' && r.pages.used >= r.pages.limit
const pagesFull = computed(() => (data.value?.rows ?? []).filter(full))

// ── Filters ──
// The chips are what the client pays; the dropdowns are the site's status, age and size (shared/utils/siteFilters.ts).
// Deleted sites (restorable for 30 days) only show under Status: Deleted
const FILTERS = [
    { key: 'all', label: 'All', test: () => true },
    { key: 'paying', label: 'Paying', test: (r: Listed) => r.status === 'paying' || r.status === 'cancelling' },
    { key: 'trial', label: 'On trial', test: (r: Listed) => r.status === 'trial' || r.status === 'waiting' },
    { key: 'free', label: 'Free', test: (r: Listed) => r.status === 'free' },
    { key: 'paused', label: 'Paused', test: (r: Listed) => r.status === 'paused' },
    { key: 'slate', label: 'Slate’s own', test: (r: Listed) => r.status === 'slate' }
] as const
const filter = ref<typeof FILTERS[number]['key']>('all')
const filters = reactive<SiteFilters>({ ...NO_SITE_FILTERS })
const clearFilters = () => Object.assign(filters, NO_SITE_FILTERS)
const shown = (r: Listed) => matchesSiteFilters(r, filters)
const countOf = (key: string) => listed.value.filter(r => shown(r) && FILTERS.find(f => f.key === key)!.test(r)).length
const STAGE_ORDER: SiteStage[] = ['live', 'connecting', 'staging', 'demo', 'paused', 'offline', 'guides', 'deleted']
const stageCount = (st: SiteStage) => listed.value.filter(r => r.stage === st).length
const stageOptions = computed(() => [{ value: 'any', label: 'Any status' }, ...STAGE_ORDER.filter(st => stageCount(st)).map(st => ({ value: st, label: `${SITE_STAGE_LABELS[st].label} (${stageCount(st)})` }))])
const table = useDataTable(() => listed.value, {
    sorters: { site: r => r.name, client: r => r.client?.name ?? '', price: r => r.agreed?.amount ?? -1, status: r => statusName[r.status], pages: r => r.pages.used / Math.max(1, r.pages.limit), created: r => r.createdAt },
    search: r => `${r.name} ${r.address} ${r.client?.name ?? ''} ${r.client?.email ?? ''}`,
    filter: () => r => shown(r) && FILTERS.find(f => f.key === filter.value)!.test(r),
    initialSort: { key: 'site', dir: 'asc' },
    pageSize: 25
})
// This browser remembers your last view
const VIEW_KEY = 'slate-admin-clients-view'
onMounted(() => {
    try {
        const saved = JSON.parse(localStorage.getItem(VIEW_KEY) ?? 'null') as { filters?: Partial<SiteFilters>, filter?: string, pageSize?: number } | null
        if (saved?.filters) Object.assign(filters, { ...NO_SITE_FILTERS, ...saved.filters, plan: 'any' })
        if (saved?.filter && FILTERS.some(f => f.key === saved.filter)) filter.value = saved.filter as typeof filter.value
        if (saved?.pageSize && PAGE_SIZES.includes(saved.pageSize)) table.pageSize = saved.pageSize
    } catch { /* a broken saved view just means the defaults */ }
    watch([filters, filter, () => table.pageSize], () => {
        localStorage.setItem(VIEW_KEY, JSON.stringify({ filters: { ...filters }, filter: filter.value, pageSize: table.pageSize }))
    }, { deep: true })
})

// ── Site actions ──
const action = ref<SiteAction | null>(null)
const refreshAll = () => Promise.all([refreshClients(), refreshSites(), useMe().refresh()])
async function restore(id: string) {
    await $fetch(`/api/admin/sites/${id}/restore`, { method: 'POST' })
    await refreshAll()
}
const canHandOver = (s: AdminSite | null) => !!s && s.mine && !s.isGuides && !s.personal && s.billing.status === 'comped'
const linkFor = (address: string) => `${address.includes('localhost') ? 'http' : 'https'}://${address}`

// ── Defaults ──
const showDefaults = ref(false)
const def = reactive<Included>({ ...(defaults.value?.included ?? DEFAULT_INCLUDED) })
const defMsg = ref('')
async function saveDefaults() {
    defMsg.value = ''
    try {
        const r = await $fetch<{ included: Included }>('/api/admin/clients/defaults', { method: 'PUT', body: { included: { ...def } } })
        Object.assign(def, r.included)
        defMsg.value = 'Saved. New clients and anyone on the defaults get this now.'
    } catch (err) {
        defMsg.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t save the defaults. Try again.'
    }
}
</script>

<template>
    <div class="admin">
        <AdminHeader />
        <main class="wrap">
            <div class="head">
                <div>
                    <h1>Sites</h1>
                    <p class="muted">Every site, what its client pays and uses. Prices are agreed with each client.</p>
                </div>
                <button class="btn btn-ghost btn-sm" type="button" :aria-expanded="showDefaults" @click="showDefaults = !showDefaults">Defaults for new clients</button>
            </div>

            <form v-if="showDefaults" class="panel box" aria-labelledby="def-h" @submit.prevent="saveDefaults">
                <h2 id="def-h">Defaults for new clients</h2>
                <p class="muted small">What trials and new clients get until you set something for them. Clients you’ve set keep theirs.</p>
                <div class="inc-grid">
                    <template v-for="f in INCLUDED_FIELDS" :key="f.key">
                        <div v-if="f.kind === 'number'" class="field">
                            <label :for="`def-${f.key}`">{{ f.label }}</label>
                            <input :id="`def-${f.key}`" v-model.number="(def as Record<string, unknown>)[f.key]" class="inp" type="number" min="1">
                        </div>
                        <label v-else-if="f.kind === 'switch'" class="radio switch"><input v-model="(def as Record<string, unknown>)[f.key]" type="checkbox"> {{ f.label }}</label>
                        <div v-else class="field">
                            <label :for="`def-${f.key}`">{{ f.label }}</label>
                            <select :id="`def-${f.key}`" v-model="def.integrations" class="inp"><option value="all">All integrations</option><option value="basic">Analytics, search and WhatsApp</option></select>
                        </div>
                    </template>
                </div>
                <span class="row"><button class="btn btn-dark btn-sm" type="submit">Save defaults</button><span v-if="defMsg" class="muted small" role="status">{{ defMsg }}</span></span>
            </form>

            <ul v-if="data" class="kpis">
                <li class="panel kpi"><span>Paying</span><b>{{ data.totals.paying }}</b></li>
                <li class="panel kpi"><span>Coming in a month</span><b>{{ formatPence(data.totals.monthlyPence) }}</b><small>Yearly prices count as a twelfth</small></li>
                <li class="panel kpi"><span>On trial</span><b>{{ data.totals.trial }}</b></li>
                <li class="panel kpi"><span>Free</span><b>{{ data.totals.free }}</b></li>
            </ul>

            <section v-if="attention && (attention.trials.length || attention.cancellations.length || pagesFull.length)" class="panel box" aria-labelledby="needs-h">
                <h2 id="needs-h">Needs you</h2>
                <ul class="plain">
                    <li v-for="t in attention.trials" :key="`t-${t.siteId}`"><NuxtLink :to="`/admin/clients/${t.siteId}`">{{ t.siteName }}</NuxtLink> <span class="muted">· {{ t.name }} · trial ends {{ date(t.trialEndsAt) }} with no price agreed</span></li>
                    <li v-for="r in pagesFull" :key="`p-${r.siteId}`"><NuxtLink :to="`/admin/clients/${r.siteId}`">{{ r.name }}</NuxtLink> <span class="muted">· has used all {{ r.pages.limit }} pages</span></li>
                    <li v-for="c in attention.cancellations" :key="c.id">
                        <NuxtLink v-if="c.siteId" :to="`/admin/clients/${c.siteId}`">{{ c.siteName ?? 'A deleted site' }}</NuxtLink><span v-else>{{ c.siteName ?? 'A deleted site' }}</span>
                        <span class="muted"> · {{ c.name }} · {{ c.reasonLabel }} · {{ c.undoneAt ? 'kept their plan' : c.endsAt ? `ends ${date(c.endsAt)}` : 'ended' }}</span>
                        <span v-if="c.comment" class="quote">“{{ c.comment }}”</span>
                    </li>
                </ul>
            </section>

            <section class="panel" aria-labelledby="list-h">
                <div class="ph">
                    <h2 id="list-h" class="visually-hidden">All sites</h2>
                    <div class="chips" role="group" aria-label="Show">
                        <button v-for="f in FILTERS" :key="f.key" type="button" class="chip" :class="{ on: filter === f.key }" :aria-pressed="filter === f.key" @click="filter = f.key">{{ f.label }} <span class="n">{{ countOf(f.key) }}</span></button>
                    </div>
                    <div class="filters">
                        <input v-model="table.q" class="inp t-q" type="search" placeholder="Search sites or clients" aria-label="Search sites or clients">
                        <label class="filter" :class="{ set: filters.stage !== 'any' }"><span class="visually-hidden">Status</span><select v-model="filters.stage" class="inp"><option v-for="o in stageOptions" :key="o.value" :value="o.value">{{ o.label }}</option></select></label>
                        <label class="filter" :class="{ set: filters.created !== 'any' }"><span class="visually-hidden">Created</span><select v-model="filters.created" class="inp"><option v-for="o in SITE_CREATED_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option></select></label>
                        <label class="filter" :class="{ set: filters.pages !== 'any' }"><span class="visually-hidden">Pages</span><select v-model="filters.pages" class="inp"><option v-for="o in SITE_PAGES_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option></select></label>
                    </div>
                    <p v-if="activeSiteFilters(filters) || table.q || filter !== 'all'" class="filter-sum muted" aria-live="polite">
                        {{ table.total }} {{ table.total === 1 ? 'site matches' : 'sites match' }}.
                        <button class="linkish" type="button" @click="clearFilters(); filter = 'all'; table.q = ''">Clear filters</button>
                    </p>
                </div>
                <div class="scroll">
                    <table class="tbl">
                        <thead><tr><SortTh :table="table" col="site" label="Site" /><SortTh :table="table" col="client" label="Client" /><SortTh :table="table" col="price" label="Price" /><SortTh :table="table" col="status" label="Status" /><SortTh :table="table" col="pages" label="Pages" /><SortTh :table="table" col="created" label="Created" /><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
                        <tbody>
                            <tr v-for="r in table.rows" :key="r.siteId" class="site-row" :class="{ deleted: r.status === 'deleted' }">
                                <td class="c-site">
                                    <span class="stack">
                                        <span class="name-row">
                                            <NuxtLink v-if="r.status !== 'deleted'" :to="`/admin/clients/${r.siteId}`" class="name">{{ r.name }}</NuxtLink>
                                            <b v-else>{{ r.name }}</b>
                                            <span v-if="r.stage !== 'live'" class="flag" :class="SITE_STAGE_LABELS[r.stage].tone" :title="SITE_STAGE_LABELS[r.stage].help">{{ SITE_STAGE_LABELS[r.stage].label }}<template v-if="r.site?.deletedAt">&nbsp;{{ formatWhen(r.site.deletedAt) }}</template></span>
                                        </span>
                                        <a class="muted small" :href="linkFor(r.address)" target="_blank" rel="noopener">{{ r.address }}</a>
                                    </span>
                                </td>
                                <td class="c-client"><span v-if="r.client" class="stack"><span>{{ r.client.name }}</span><span class="muted small">{{ r.client.email }}</span></span><span v-else class="muted">Slate</span></td>
                                <td class="c-price"><span class="stack" :title="r.status === 'slate' || r.status === 'deleted' ? undefined : `Included: ${short(r.included)}${r.ownIncluded ? '' : ' (the defaults)'}`"><b>{{ price(r) || '—' }}</b><span class="muted small">{{ how(r) }}</span></span></td>
                                <td class="c-status"><span class="pill" :class="r.status">{{ statusName[r.status] }}</span></td>
                                <td class="c-pages">
                                    <span class="stack">
                                        <span class="small">{{ r.pages.used }}<template v-if="r.status !== 'deleted'"> of {{ r.status === 'slate' ? 'any' : r.pages.limit }}</template><span class="phone-only">&nbsp;pages</span></span>
                                        <span v-if="r.status !== 'slate' && r.status !== 'deleted'" class="bar" :class="{ full: full(r) }"><span :style="{ width: `${Math.min(100, Math.round(r.pages.used / Math.max(1, r.pages.limit) * 100))}%` }" /></span>
                                    </span>
                                </td>
                                <td class="c-created muted small"><span class="phone-only">Created </span>{{ r.createdAt ? formatWhen(r.createdAt) : '' }}</td>
                                <td class="actions">
                                    <div class="row-actions">
                                        <template v-if="r.status === 'deleted'">
                                            <button class="btn btn-ghost btn-sm" type="button" @click="restore(r.siteId)">Restore</button>
                                            <button class="btn btn-ghost btn-sm del-btn" type="button" :aria-label="`Delete ${r.name} for good`" @click="action = { kind: 'purge', site: { id: r.siteId, name: r.name } }">Delete for good</button>
                                        </template>
                                        <template v-else>
                                            <button v-if="canHandOver(r.site)" class="btn btn-ghost btn-sm" type="button" :aria-label="`Hand ${r.name} over to its business`" @click="action = { kind: 'hand', site: { id: r.siteId, name: r.name } }">Hand over</button>
                                            <button v-if="!r.site?.isGuides" class="btn btn-ghost btn-sm icon-btn del-btn" type="button" :aria-label="`Delete ${r.name}`" title="Delete" @click="action = { kind: 'delete', site: { id: r.siteId, name: r.name } }">
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>
                                                <span class="phone-only">Delete</span>
                                            </button>
                                            <NuxtLink class="btn btn-dark btn-sm icon-btn" :to="`/sites/${r.siteId}`" :aria-label="`Open ${r.name} in the CMS`" title="Open in the CMS">
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                                                <span class="phone-only">Open</span>
                                            </NuxtLink>
                                        </template>
                                    </div>
                                </td>
                            </tr>
                            <tr v-if="!table.total"><td colspan="7" class="muted">{{ listed.length ? 'No sites match.' : 'No sites yet.' }}</td></tr>
                        </tbody>
                    </table>
                </div>
                <TablePager :table="table" noun="sites" />
            </section>
            <AdminSiteDialogs :action="action" @close="action = null" @done="refreshAll" />
        </main>
    </div>
</template>

<style scoped>
.admin { background: var(--paper); min-height: 100vh; }
.wrap { display: flex; flex-direction: column; gap: 20px; margin: 0 auto; max-width: 1200px; padding: 28px 40px 56px; }
@media (max-width: 600px) { .wrap { padding-left: 16px; padding-right: 16px; } }
.head { align-items: flex-start; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; }
.head p { margin: 6px 0 0; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
h2 { font-size: 18px; margin: 0; }
.box { display: flex; flex-direction: column; gap: 14px; padding: 20px; }
.box p { margin: 0; }
.small { font-size: 13px; }
.kpis { display: grid; gap: 14px; grid-template-columns: repeat(4, minmax(0, 1fr)); list-style: none; margin: 0; padding: 0; }
.kpi { display: flex; flex-direction: column; gap: 4px; padding: 16px 18px; }
.kpi span { color: var(--text-muted); font-size: 13px; font-weight: 700; }
.kpi b { font-size: 26px; letter-spacing: -.02em; }
.kpi small { color: var(--text-muted); font-size: 12px; }
@media (max-width: 800px) { .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.plain { display: flex; flex-direction: column; gap: 8px; list-style: none; margin: 0; padding: 0; }
.quote { color: var(--text-muted); display: block; font-size: 14px; margin-top: 2px; }
.ph { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between; padding: 16px 20px; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip { background: var(--white); border: 1.5px solid var(--line); border-radius: 999px; cursor: pointer; font: inherit; font-size: 14px; font-weight: 600; height: 34px; padding: 0 12px; }
.chip.on { background: var(--quarry); border-color: var(--quarry); color: var(--white); }
.chip .n { opacity: .65; margin-left: 2px; }
.t-q { font-size: 14px; height: 36px; width: 240px; }
.scroll { overflow-x: auto; }
.stack { display: flex; flex-direction: column; gap: 2px; }
.name { font-weight: 700; }
.pill { background: var(--mist); border-radius: 999px; font-size: 12px; font-weight: 700; padding: 3px 9px; white-space: nowrap; }
.pill.paying, .pill.free { background: #e8f3ec; color: var(--ok-text); }
.pill.trial, .pill.waiting { background: #e8eefb; color: #2c4a8a; }
.pill.cancelling, .pill.paused { background: #fbeceb; color: var(--danger); }
.bar { background: var(--mist); border-radius: 999px; display: block; height: 6px; overflow: hidden; width: 90px; }
.bar span { background: var(--ok); display: block; height: 100%; }
.bar.full span { background: var(--danger); }
.filters { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.filter select { cursor: pointer; font-size: 14px; height: 36px; max-width: 210px; padding-right: 32px; width: auto; }
.filter.set select { border-color: var(--quarry); box-shadow: inset 0 0 0 1px var(--quarry); font-weight: 600; }
.filter-sum { flex-basis: 100%; font-size: 14px; margin: 0; }
.linkish { background: none; border: 0; color: var(--heather); cursor: pointer; font: inherit; font-weight: 600; padding: 0; text-decoration: underline; }
.name-row { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.flag { background: var(--mist); border-radius: 999px; color: var(--text-muted); font-size: 12px; font-weight: 700; padding: 2px 8px; white-space: nowrap; }
.flag.green { background: #e3f1e6; color: #1d6b34; }
.flag.amber { background: #fdf2dc; color: #8a5a00; }
.flag.red { background: #fbeceb; color: #b3261e; }
.flag.purple { background: #e8e6f3; color: var(--heather); }
.pill.deleted { background: #fbeceb; color: var(--danger); }
tr.deleted td { opacity: .75; }
.actions { width: 1%; }
.row-actions { align-items: center; display: flex; gap: 8px; justify-content: flex-end; }
.row-actions .btn { gap: 6px; white-space: nowrap; }
.icon-btn { justify-content: center; min-width: 34px; padding-left: 0; padding-right: 0; }
.del-btn:hover { color: var(--danger); }
.phone-only { display: none; }
/* Phones: each site is a card (name, client and price, status and pages, then the buttons) instead of a table to scroll sideways */
@media (max-width: 760px) {
    .tbl thead { display: none; }
    .tbl, .tbl tbody { display: block; min-width: 0; }
    .tbl .site-row { border-bottom: 1px solid var(--line-soft); display: grid; gap: 10px 12px; grid-template-areas: 'site site' 'client price' 'status pages' 'created created' 'act act'; grid-template-columns: minmax(0, 1fr) auto; padding: 16px; }
    .tbl .site-row td { border: 0; display: block; padding: 0; width: auto; }
    .c-site { grid-area: site; }
    .c-client { grid-area: client; min-width: 0; overflow-wrap: anywhere; }
    .c-price { grid-area: price; text-align: right; }
    .c-status { grid-area: status; }
    .c-pages { grid-area: pages; justify-self: end; }
    .c-created { grid-area: created; }
    .tbl .site-row .actions { grid-area: act; }
    .row-actions .btn { flex: 1; justify-content: center; min-height: 42px; }
    .icon-btn { padding: 0 12px; }
    .icon-btn svg { display: none; }
    .phone-only { display: inline; }
    .t-q { width: 100%; }
    .filters { width: 100%; }
    .filter { flex: 1 1 calc(50% - 4px); min-width: 0; }
    .filter select { max-width: none; width: 100%; }
}
.inc-grid { align-items: end; display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); }
.field { display: flex; flex-direction: column; gap: 4px; }
.field label { font-size: 14px; font-weight: 600; }
.inp { font-size: 15px; height: 42px; }
.radio { align-items: center; display: flex; gap: 8px; }
.switch { height: 42px; }
.row { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; }
</style>
