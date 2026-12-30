<script setup lang="ts">
// CMS › Customers (design: CMS · Customers): everyone who's made an account on the site
definePageMeta({ layout: 'cms', middleware: 'auth' })
const route = useRoute()
const siteId = String(route.params.siteId)
const fetcher = useRequestFetch()
useHead({ title: 'Customers · Slate' })

interface Row { id: string, name: string, email: string, phone: string, bookings: number, upcoming: number, next: string | null, joined: string, lastSeen: string | null }
const { data, error } = await useAsyncData(`customers-${siteId}`, () => fetcher<{ on: boolean, totals: { customers: number, newThisMonth: number, withUpcoming: number }, rows: Row[] }>(`/api/sites/${siteId}/customers`))

const FILTERS = [
    { key: 'all', label: 'All', test: () => true },
    { key: 'upcoming', label: 'Upcoming booking', test: (r: Row) => r.upcoming > 0 },
    { key: 'none', label: 'No bookings yet', test: (r: Row) => r.bookings === 0 }
] as const
const filter = ref<(typeof FILTERS)[number]['key']>('all')
const countOf = (k: string) => (data.value?.rows ?? []).filter(FILTERS.find(f => f.key === k)!.test).length
const table = useDataTable(() => data.value?.rows ?? [], {
    sorters: { name: r => (r.name || r.email).toLowerCase(), next: r => r.next ?? '9999', bookings: r => r.bookings, joined: r => r.joined, seen: r => r.lastSeen ?? '' },
    search: r => `${r.name} ${r.email} ${r.phone}`,
    filter: () => FILTERS.find(f => f.key === filter.value)!.test
})

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
/** "Sat 10 Jan" from "2027-01-10T10:00" */
function nextLabel(key: string | null) {
    if (!key) return '–'
    const [y, m, d] = key.slice(0, 10).split('-').map(Number)
    return `${DAYS[new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()]} ${d} ${MONTHS[m! - 1]}`
}
function dayLabel(iso: string | null) {
    if (!iso) return 'Not yet'
    const d = new Date(iso)
    const today = new Date()
    const days = Math.floor((new Date(today.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86400000)
    if (days === 0) return 'Today'
    if (days === 1) return 'Yesterday'
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(d.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {}) })
}
const bookingsLabel = (r: Row) => r.bookings === 0 ? 'None yet' : r.upcoming ? `${r.bookings} · ${r.upcoming} upcoming` : String(r.bookings)
</script>

<template>
    <div class="page">
        <div class="head">
            <div>
                <h1>Customers</h1>
                <p class="muted">People who’ve made an account on your site. They sign in with an email link to see and cancel their bookings.</p>
            </div>
            <a v-if="data?.rows.length" class="btn btn-ghost btn-sm" :href="`/api/sites/${siteId}/customers?format=csv`" download>Download as a spreadsheet</a>
        </div>

        <p v-if="error" class="panel box muted" role="alert">{{ error.statusCode === 404 ? 'Customer accounts aren’t part of your plan yet. Ask us in Support if you’d like them.' : 'Couldn’t load your customers. Refresh the page to try again.' }}</p>

        <template v-else-if="data">
            <p v-if="!data.on" class="banner">Customer accounts are off, so nobody can sign in at the moment. Turn them on in <NuxtLink :to="`/sites/${siteId}/settings#customers`">Settings</NuxtLink>.</p>

            <ul class="kpis">
                <li class="panel kpi"><span>Customers</span><b>{{ data.totals.customers }}</b></li>
                <li class="panel kpi"><span>New this month</span><b>{{ data.totals.newThisMonth }}</b></li>
                <li class="panel kpi"><span>With an upcoming booking</span><b>{{ data.totals.withUpcoming }}</b></li>
            </ul>

            <section class="panel" aria-labelledby="list-h">
                <div class="ph">
                    <h2 id="list-h" class="visually-hidden">All customers</h2>
                    <div class="chips" role="group" aria-label="Show">
                        <button v-for="f in FILTERS" :key="f.key" type="button" class="chip" :class="{ on: filter === f.key }" :aria-pressed="filter === f.key" @click="filter = f.key">{{ f.label }} <span class="n">{{ countOf(f.key) }}</span></button>
                    </div>
                    <input v-model="table.q" class="inp t-q" type="search" placeholder="Search customers" aria-label="Search customers">
                </div>
                <div class="scroll">
                    <table class="tbl">
                        <thead><tr><SortTh :table="table" col="name" label="Name" /><SortTh :table="table" col="next" label="Next booking" /><SortTh :table="table" col="bookings" label="Bookings" /><SortTh :table="table" col="joined" label="Joined" class="hide-sm" /><SortTh :table="table" col="seen" label="Last signed in" class="hide-sm" /></tr></thead>
                        <tbody>
                            <tr v-for="r in table.rows" :key="r.id">
                                <td><span class="stack"><NuxtLink :to="`/sites/${siteId}/customers/${r.id}`" class="name">{{ r.name || r.email }}</NuxtLink><span class="muted small">{{ r.email }}</span></span></td>
                                <td>{{ nextLabel(r.next) }}</td>
                                <td :class="{ muted: !r.bookings }">{{ bookingsLabel(r) }}</td>
                                <td class="hide-sm">{{ dayLabel(r.joined) }}</td>
                                <td class="hide-sm">{{ dayLabel(r.lastSeen) }}</td>
                            </tr>
                            <tr v-if="!table.total"><td colspan="5" class="muted">{{ data.rows.length ? 'No customers match.' : 'No customers yet. When someone signs in on your site, they show here.' }}</td></tr>
                        </tbody>
                    </table>
                </div>
                <TablePager :table="table" noun="customers" />
            </section>
        </template>
    </div>
</template>

<style scoped>
.page { display: flex; flex-direction: column; gap: 20px; }
.head { align-items: flex-start; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; }
.head p { margin: 6px 0 0; max-width: 620px; }
.box { padding: 20px; }
.banner { background: #fff6e6; border-radius: var(--radius-lg); box-shadow: inset 0 0 0 1px #f2d7a6; margin: 0; padding: 14px 18px; }
.banner a { font-weight: 700; }
.small { font-size: 13px; }
.kpis { display: grid; gap: 14px; grid-template-columns: repeat(3, minmax(0, 1fr)); list-style: none; margin: 0; padding: 0; }
.kpi { display: flex; flex-direction: column; gap: 4px; padding: 16px 18px; }
.kpi span { color: var(--text-muted); font-size: 13px; font-weight: 700; }
.kpi b { font-size: 26px; letter-spacing: -.02em; }
@media (max-width: 700px) { .kpis { grid-template-columns: 1fr; } }
.ph { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between; padding: 16px 20px; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip { background: var(--white); border: 1.5px solid var(--line); border-radius: 999px; cursor: pointer; font: inherit; font-size: 14px; font-weight: 600; height: 34px; padding: 0 12px; }
.chip.on { background: var(--quarry); border-color: var(--quarry); color: var(--white); }
.chip .n { opacity: .65; margin-left: 2px; }
.t-q { font-size: 14px; height: 36px; width: 240px; }
.scroll { overflow-x: auto; }
@media (min-width: 641px) { .tbl { min-width: 620px; } }
.stack { display: flex; flex-direction: column; gap: 2px; }
.name { font-weight: 700; }
</style>
