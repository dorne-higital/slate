<script setup lang="ts">
// Admin › Clients: every site, what its client pays, what's included and what they use. Platform admins only.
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

const [{ data }, { data: attention }, { data: defaults }] = await Promise.all([
    useAsyncData('admin-clients', () => fetcher<{ totals: Totals, rows: Row[] }>('/api/admin/clients')),
    useAsyncData('admin-billing-attention', () => fetcher<Attention>('/api/admin/billing/attention')),
    useAsyncData('admin-client-defaults', () => fetcher<{ included: Included }>('/api/admin/clients/defaults'))
])
const date = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''
const statusName: Record<Status, string> = { paying: 'Paying', trial: 'On trial', waiting: 'Waiting for card', cancelling: 'Cancelling', paused: 'Paused', free: 'Free', slate: 'Slate’s own' }
const price = (r: Row) => !r.agreed ? '' : r.agreed.free ? 'Free' : `${formatPence(r.agreed.amount)}/${r.agreed.interval === 'year' ? 'yr' : 'mo'}`
const how = (r: Row) => !r.agreed || r.agreed.free ? '' : r.agreed.collection === 'invoice' ? 'Invoice' : 'Card'
const short = (i: Included) => [
    `${i.formsPerSite} forms`,
    i.peoplePerSite === 1 ? 'just them' : `${i.peoplePerSite} people`,
    `${i.storageGB} GB`,
    ...(i.sites > 1 ? [`${i.sites} sites`] : []),
    ...(i.blog ? ['blog'] : []),
    ...(i.foodMenus ? ['menus'] : []),
    ...(i.integrations === 'basic' ? ['basic integrations'] : [])
].join(' · ')
const full = (r: Row) => r.status !== 'slate' && r.pages.used >= r.pages.limit
const pagesFull = computed(() => (data.value?.rows ?? []).filter(full))

// ── Filters ──
const FILTERS = [
    { key: 'all', label: 'All', test: () => true },
    { key: 'paying', label: 'Paying', test: (r: Row) => r.status === 'paying' || r.status === 'cancelling' },
    { key: 'trial', label: 'On trial', test: (r: Row) => r.status === 'trial' || r.status === 'waiting' },
    { key: 'free', label: 'Free', test: (r: Row) => r.status === 'free' },
    { key: 'paused', label: 'Paused', test: (r: Row) => r.status === 'paused' },
    { key: 'slate', label: 'Slate’s own', test: (r: Row) => r.status === 'slate' }
] as const
const filter = ref<typeof FILTERS[number]['key']>('all')
const countOf = (key: string) => (data.value?.rows ?? []).filter(FILTERS.find(f => f.key === key)!.test).length
const table = useDataTable(() => data.value?.rows ?? [], {
    sorters: { site: r => r.name, client: r => r.client?.name ?? '', price: r => r.agreed?.amount ?? -1, status: r => statusName[r.status], pages: r => r.pages.used / Math.max(1, r.pages.limit) },
    search: r => `${r.name} ${r.address} ${r.client?.name ?? ''} ${r.client?.email ?? ''}`,
    filter: () => FILTERS.find(f => f.key === filter.value)!.test,
    initialSort: { key: 'site', dir: 'asc' },
    pageSize: 25
})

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
                    <h1>Clients</h1>
                    <p class="muted">Every site, what its client pays, what’s included and what they use. Prices are agreed with each client.</p>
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
                    <h2 id="list-h" class="visually-hidden">All clients</h2>
                    <div class="chips" role="group" aria-label="Show">
                        <button v-for="f in FILTERS" :key="f.key" type="button" class="chip" :class="{ on: filter === f.key }" :aria-pressed="filter === f.key" @click="filter = f.key">{{ f.label }} <span class="n">{{ countOf(f.key) }}</span></button>
                    </div>
                    <input v-model="table.q" class="inp t-q" type="search" placeholder="Search sites or clients" aria-label="Search sites or clients">
                </div>
                <div class="scroll">
                    <table class="tbl">
                        <thead><tr><SortTh :table="table" col="site" label="Site" /><SortTh :table="table" col="client" label="Client" /><SortTh :table="table" col="price" label="Price" /><SortTh :table="table" col="status" label="Status" /><SortTh :table="table" col="pages" label="Pages" /><th scope="col">What’s included</th></tr></thead>
                        <tbody>
                            <tr v-for="r in table.rows" :key="r.siteId">
                                <td><span class="stack"><NuxtLink :to="`/admin/clients/${r.siteId}`" class="name">{{ r.name }}</NuxtLink><span class="muted small">{{ r.address }}</span></span></td>
                                <td><span v-if="r.client" class="stack"><span>{{ r.client.name }}</span><span class="muted small">{{ r.client.email }}</span></span><span v-else class="muted">Slate</span></td>
                                <td><span class="stack"><b>{{ price(r) || '—' }}</b><span class="muted small">{{ how(r) }}</span></span></td>
                                <td><span class="pill" :class="r.status">{{ statusName[r.status] }}</span></td>
                                <td>
                                    <span class="stack">
                                        <span class="small">{{ r.pages.used }} of {{ r.status === 'slate' ? 'any' : r.pages.limit }}</span>
                                        <span v-if="r.status !== 'slate'" class="bar" :class="{ full: full(r) }"><span :style="{ width: `${Math.min(100, Math.round(r.pages.used / Math.max(1, r.pages.limit) * 100))}%` }" /></span>
                                    </span>
                                </td>
                                <td class="muted small inc-cell">{{ r.status === 'slate' ? 'Everything' : short(r.included) }}<template v-if="r.status !== 'slate' && !r.ownIncluded"> · defaults</template></td>
                            </tr>
                            <tr v-if="!table.total"><td colspan="6" class="muted">{{ data?.rows.length ? 'No sites match.' : 'No sites yet.' }}</td></tr>
                        </tbody>
                    </table>
                </div>
                <TablePager :table="table" noun="sites" />
            </section>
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
.inc-cell { max-width: 280px; }
.inc-grid { align-items: end; display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); }
.field { display: flex; flex-direction: column; gap: 4px; }
.field label { font-size: 14px; font-weight: 600; }
.inp { font-size: 15px; height: 42px; }
.radio { align-items: center; display: flex; gap: 8px; }
.switch { height: 42px; }
.row { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; }
</style>
