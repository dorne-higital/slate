<script setup lang="ts">
// Platform admin: every site on Slate. The API refuses anyone who isn't a platform admin.
definePageMeta({ middleware: 'auth' })
const { me, signOut } = useMe()
if (!me.value?.isPlatformAdmin) await navigateTo(me.value?.sites[0] ? `/sites/${me.value.sites[0].id}` : '/')

interface AdminSite {
    id: string
    name: string
    slug: string
    address: string
    ownerName: string | null
    ownerEmail: string | null
    pageCount: number
    createdAt: string
    deletedAt: string | null
    offline: boolean
    // Slate's own guides site (powers slatecms.co.uk/guides)
    isGuides?: boolean
    // Your own sites (you're a member), as opposed to clients' sites
    mine: boolean
    // Marked as your own business's site: no Hand over
    personal?: boolean
    stage: SiteStage
    billing: { status: BillingStatus, plan: string | null }
}

const fetcher = useRequestFetch()
interface AdminOverview {
    live: boolean
    sites: { live: number, offline: number, deleted: number, new7: number }
    people: { total: number, new7: number, new30: number }
    billing: { trial: number, expired: number, pastDue: number, cancelling: number, starter: number, business: number, studio: number, paying: number, mrr: number, domainRevenueYear: number }
    domains: { active: number, pending: number, error: number, bought: number, failedOrders: number }
    activity: { replies7: number, published7: number }
    support: { open: number }
    signups: { day: string, n: number }[]
    recentUsers: { name: string, email: string, createdAt: string, siteName: string | null, siteId: string | null }[]
    attention: { kind: string, text: string, detail: string, link?: string }[]
}
const { data: ov } = await useAsyncData('admin-overview', () => fetcher<AdminOverview>('/api/admin/overview'))
const maxSignup = computed(() => Math.max(1, ...(ov.value?.signups ?? []).map(d => d.n)))
const planBars = computed(() => {
    const b = ov.value?.billing
    if (!b) return []
    const rows = [
        { label: 'Free trial', n: b.trial, cls: 'trial' },
        { label: 'Starter', n: b.starter, cls: 'starter' },
        { label: 'Business', n: b.business, cls: 'business' },
        { label: 'Studio', n: b.studio, cls: 'studio' },
        { label: 'Paused (trial ended)', n: b.expired, cls: 'expired' }
    ]
    const max = Math.max(1, ...rows.map(r => r.n))
    return rows.map(r => ({ ...r, pct: Math.round((r.n / max) * 100) }))
})
const whose = ref<'all' | 'mine' | 'clients'>('all')
// The dropdowns beside the search box. Deleted sites (restorable for 30 days) only show under Status: Deleted
const filters = reactive<SiteFilters>({ ...NO_SITE_FILTERS, stage: 'live' })
const clearFilters = () => Object.assign(filters, NO_SITE_FILTERS)
const STAGE_ORDER: SiteStage[] = ['live', 'connecting', 'staging', 'paused', 'offline', 'guides', 'deleted']
const stageCount = (st: SiteStage) => (data.value?.sites ?? []).filter(s => s.stage === st).length
const stageOptions = computed(() => [{ value: 'any', label: 'Any status' }, ...STAGE_ORDER.filter(st => stageCount(st)).map(st => ({ value: st, label: `${SITE_STAGE_LABELS[st].label} (${stageCount(st)})` }))])
const planOptions = sitePlanOptions(PLANS.map(p => p.name))
const whoseName = { all: 'All', mine: 'Your sites', clients: 'Client sites' } as const
const whoseCount = (w: 'all' | 'mine' | 'clients') => (data.value?.sites ?? []).filter(s => !s.deletedAt && (w === 'all' || (w === 'mine') === s.mine)).length
const statusName: Record<BillingStatus, string> = { comped: 'No bill', trial: 'Trial', active: 'Paying', past_due: 'Payment failed', expired: 'Paused' }
const { data, refresh } = await useAsyncData('admin-sites', () => fetcher<{ totals: { sites: number, users: number }, sites: AdminSite[] }>('/api/admin/sites'))
useHead({ title: 'All sites · Slate' })

// Register-interest list from the coming-soon page
const signupLink = ref<{ url: string, expiresAt: string } | null>(null)
const linkBusy = ref(false)
const linkCopied = ref(false)
async function makeSignupLink() {
    linkBusy.value = true
    try {
        signupLink.value = await $fetch<{ url: string, expiresAt: string }>('/api/admin/signup-link', { method: 'POST' })
    } finally {
        linkBusy.value = false
    }
}
async function copyLink() {
    if (!signupLink.value) return
    await navigator.clipboard?.writeText(signupLink.value.url).catch(() => {})
    linkCopied.value = true
}
interface Interested { id: string, email: string, name: string | null, business: string | null, createdAt: string }
const { data: interest, refresh: refreshInterest } = await useAsyncData('admin-interest', () => fetcher<Interested[]>('/api/admin/interest'), { default: () => [] })
const showAllInterest = ref(false)
const interestShown = computed(() => showAllInterest.value ? interest.value : interest.value.slice(0, 8))
async function removeInterest(id: string) {
    await $fetch(`/api/admin/interest/${id}`, { method: 'DELETE' })
    await refreshInterest()
}
const { comingSoon } = useRuntimeConfig().public

const table = useDataTable(() => data.value?.sites ?? [], {
    sorters: { site: x => x.name, owner: x => x.ownerName ?? x.ownerEmail, plan: x => x.billing.plan ?? statusName[x.billing.status], pages: x => x.pageCount, created: x => x.createdAt },
    search: x => [x.name, x.address, x.ownerName ?? '', x.ownerEmail ?? ''].join(' '),
    filter: () => x => matchesSiteFilters(x, filters) && (whose.value === 'all' || (whose.value === 'mine') === x.mine),
    initialSort: { key: 'created', dir: 'desc' },
    pageSize: 10
})

// Live sites, 10 a page, until you choose otherwise; then this browser remembers your last view
const VIEW_KEY = 'slate-admin-sites-view'
onMounted(() => {
    try {
        const saved = JSON.parse(localStorage.getItem(VIEW_KEY) ?? 'null') as { filters?: Partial<SiteFilters>, whose?: typeof whose.value, pageSize?: number } | null
        if (saved?.filters) Object.assign(filters, { ...NO_SITE_FILTERS, ...saved.filters })
        if (saved?.whose && saved.whose in whoseName) whose.value = saved.whose
        if (saved?.pageSize && PAGE_SIZES.includes(saved.pageSize)) table.pageSize = saved.pageSize
    } catch { /* a broken saved view just means the defaults */ }
    watch([filters, whose, () => table.pageSize], () => {
        localStorage.setItem(VIEW_KEY, JSON.stringify({ filters: { ...filters }, whose: whose.value, pageSize: table.pageSize }))
    }, { deep: true })
})
async function restore(id: string) {
    await $fetch(`/api/admin/sites/${id}/restore`, { method: 'POST' })
    await refresh()
    await useMe().refresh()
}
// Hand over: a site Slate built becomes the business's own (their account, owner, payer)
const handing = ref<AdminSite | null>(null)
const hand = reactive({ name: '', email: '', goLive: true, busy: false, error: '', done: null as null | { existing: boolean, link: string | null, emailed: boolean } })
function startHandOver(s: AdminSite) {
    handing.value = s
    Object.assign(hand, { name: '', email: '', goLive: true, busy: false, error: '', done: null })
}
async function markPersonal() {
    if (!handing.value) return
    hand.busy = true
    hand.error = ''
    try {
        await $fetch(`/api/admin/sites/${handing.value.id}/personal`, { method: 'POST', body: { personal: true } })
        await refresh()
        closeDialogs()
    } catch (e: any) {
        hand.error = e?.data?.statusMessage ?? 'That didn’t work. Please try again.'
    } finally {
        hand.busy = false
    }
}
async function handOver() {
    if (!handing.value) return
    hand.busy = true
    hand.error = ''
    try {
        hand.done = await $fetch(`/api/admin/sites/${handing.value.id}/hand-over`, { method: 'POST', body: { name: hand.name, email: hand.email, goLive: hand.goLive } })
        await refresh()
    } catch (e: any) {
        hand.error = e?.data?.statusMessage ?? 'That didn’t work. Please try again.'
    } finally {
        hand.busy = false
    }
}
const handCopied = ref(false)
async function copyHandLink() {
    if (!hand.done?.link) return
    await navigator.clipboard.writeText(hand.done.link)
    handCopied.value = true
    setTimeout(() => { handCopied.value = false }, 2000)
}

// Delete: the same as an owner deleting it (restorable here for 30 days); typing the name confirms it
const deleting = ref<AdminSite | null>(null)
const del = reactive({ confirm: '', busy: false, error: '' })
function startDelete(s: AdminSite) {
    deleting.value = s
    Object.assign(del, { confirm: '', busy: false, error: '' })
}
async function deleteSite() {
    if (!deleting.value) return
    del.busy = true
    del.error = ''
    try {
        await $fetch(`/api/sites/${deleting.value.id}/delete`, { method: 'POST', body: { confirm: del.confirm } })
        deleting.value = null
        await refresh()
    } catch (e: any) {
        del.error = e?.data?.statusMessage ?? 'That didn’t work. Please try again.'
    } finally {
        del.busy = false
    }
}
// Delete for good: only for a site already deleted; it can't be restored after this
const purging = ref<AdminSite | null>(null)
const purge = reactive({ confirm: '', busy: false, error: '' })
function startPurge(s: AdminSite) {
    purging.value = s
    Object.assign(purge, { confirm: '', busy: false, error: '' })
}
async function purgeSite() {
    if (!purging.value) return
    purge.busy = true
    purge.error = ''
    try {
        await $fetch(`/api/admin/sites/${purging.value.id}/purge`, { method: 'POST', body: { confirm: purge.confirm } })
        await refresh()
        purging.value = null
    } catch (e: any) {
        purge.error = e?.data?.statusMessage ?? 'That didn’t work. Please try again.'
    } finally {
        purge.busy = false
    }
}
function closeDialogs() {
    handing.value = null
    deleting.value = null
    purging.value = null
}
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeDialogs() }
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

const linkFor = (address: string) => `${address.includes('localhost') ? 'http' : 'https'}://${address}`
</script>

<template>
    <div class="admin">
        <AdminHeader />

        <main class="wrap">
            <div class="head">
                <h1>Slate dashboard</h1>
                <p class="muted big">Everything across Slate. {{ ov?.live ? 'Payments are live.' : 'Payments are in Stripe test mode, so revenue here is test money.' }}</p>
            </div>

            <div class="list-head">
                <h2>{{ whose === 'all' ? 'All sites' : whoseName[whose] }} <span class="muted">{{ whoseCount(whose) }}</span></h2>
                <div class="seg" role="group" aria-label="Whose sites">
                    <button v-for="w in (['all', 'mine', 'clients'] as const)" :key="w" type="button" :class="{ on: whose === w }" :aria-pressed="whose === w" @click="whose = w">{{ whoseName[w] }} <span class="n">{{ whoseCount(w) }}</span></button>
                </div>
            </div>

            <div class="filters">
                <label class="search">
                    <span class="visually-hidden">Search sites</span>
                    <input v-model="table.q" class="inp" type="search" placeholder="Search sites, addresses, owners">
                </label>
                <label class="filter" :class="{ set: filters.stage !== 'any' }">
                    <span class="visually-hidden">Status</span>
                    <select v-model="filters.stage" class="inp"><option v-for="o in stageOptions" :key="o.value" :value="o.value">{{ o.label }}</option></select>
                </label>
                <label class="filter" :class="{ set: filters.plan !== 'any' }">
                    <span class="visually-hidden">Plan</span>
                    <select v-model="filters.plan" class="inp"><option v-for="o in planOptions" :key="o.value" :value="o.value">{{ o.label }}</option></select>
                </label>
                <label class="filter" :class="{ set: filters.created !== 'any' }">
                    <span class="visually-hidden">Created</span>
                    <select v-model="filters.created" class="inp"><option v-for="o in SITE_CREATED_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option></select>
                </label>
                <label class="filter" :class="{ set: filters.pages !== 'any' }">
                    <span class="visually-hidden">Pages</span>
                    <select v-model="filters.pages" class="inp"><option v-for="o in SITE_PAGES_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option></select>
                </label>
                <p v-if="activeSiteFilters(filters) || table.q" class="filter-sum muted" aria-live="polite">
                    {{ table.total }} {{ table.total === 1 ? 'site matches' : 'sites match' }}.
                    <button class="linkish" type="button" @click="clearFilters(); table.q = ''">Clear filters</button>
                </p>
            </div>

            <section class="panel scroll" aria-label="All sites">
                <table class="tbl">
                    <thead><tr><SortTh :table="table" col="site" label="Site" /><SortTh :table="table" col="owner" label="Owner" /><SortTh :table="table" col="plan" label="Plan" /><SortTh :table="table" col="pages" label="Pages" /><SortTh :table="table" col="created" label="Created" /><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
                    <tbody>
                        <tr v-for="s in table.rows" :key="s.id" class="site-row" :class="{ deleted: s.deletedAt }">
                            <td class="c-site">
                                <span class="site">
                                    <span class="badge" aria-hidden="true">{{ s.name[0] }}</span>
                                    <span class="site-text">
                                        <span class="name-row">
                                            <NuxtLink v-if="!s.deletedAt" class="rl" :to="`/sites/${s.id}`">{{ s.name }}</NuxtLink>
                                            <b v-else>{{ s.name }}</b>
                                            <span class="flag" :class="SITE_STAGE_LABELS[s.stage].tone" :title="SITE_STAGE_LABELS[s.stage].help">{{ SITE_STAGE_LABELS[s.stage].label }}<template v-if="s.stage === 'deleted' && s.deletedAt">&nbsp;{{ formatWhen(s.deletedAt) }}</template></span>
                                        </span>
                                        <a class="muted" :href="linkFor(s.address)" target="_blank" rel="noopener">{{ s.address }}</a>
                                    </span>
                                </span>
                            </td>
                            <td class="c-owner"><span class="site-text"><span>{{ s.ownerName ?? 'No owner' }}</span><span class="muted">{{ s.ownerEmail }}</span></span></td>
                            <td class="c-plan"><span class="plan-tag" :class="s.billing.status">{{ s.billing.plan ?? statusName[s.billing.status] }}</span></td>
                            <td class="c-pages">{{ s.pageCount }}<span class="phone-only">&nbsp;{{ s.pageCount === 1 ? 'page' : 'pages' }}</span></td>
                            <td class="c-created muted"><span class="phone-only">Created </span>{{ formatWhen(s.createdAt) }}</td>
                            <td class="actions">
                                <div class="row-actions">
                                    <template v-if="s.deletedAt">
                                        <button class="btn btn-ghost btn-sm" type="button" @click="restore(s.id)">Restore</button>
                                        <button class="btn btn-ghost btn-sm del-btn" type="button" :aria-label="`Delete ${s.name} for good`" @click="startPurge(s)">Delete for good</button>
                                    </template>
                                    <template v-else>
                                        <button v-if="s.mine && !s.isGuides && !s.personal && s.billing.status === 'comped'" class="btn btn-ghost btn-sm" type="button" :aria-label="`Hand ${s.name} over to its business`" @click="startHandOver(s)">Hand over</button>
                                        <NuxtLink class="btn btn-ghost btn-sm" :to="`/admin/billing?site=${s.id}`" :aria-label="`Billing for ${s.name}`">Billing</NuxtLink>
                                        <button v-if="!s.isGuides" class="btn btn-ghost btn-sm icon-btn del-btn" type="button" :aria-label="`Delete ${s.name}`" title="Delete" @click="startDelete(s)">
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>
                                            <span class="phone-only">Delete</span>
                                        </button>
                                        <NuxtLink class="btn btn-dark btn-sm icon-btn" :to="`/sites/${s.id}`" :aria-label="`Open ${s.name} in the CMS`" title="Open in the CMS">
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                                            <span class="phone-only">Open</span>
                                        </NuxtLink>
                                    </template>
                                </div>
                            </td>
                        </tr>
                        <tr v-if="!table.total"><td colspan="6" class="muted">No sites match.</td></tr>
                    </tbody>
                </table>
                <TablePager :table="table" noun="sites" />
            </section>

            <AdminSlateEmail />

            <ul v-if="ov" class="kpis" aria-label="Key numbers">
                <li class="panel kpi hi"><span>Monthly revenue</span><b>{{ formatPence(ov.billing.mrr) }}</b><small>{{ ov.billing.paying }} paying {{ ov.billing.paying === 1 ? 'account' : 'accounts' }}<template v-if="ov.billing.domainRevenueYear"> · domains {{ formatPence(ov.billing.domainRevenueYear) }}/yr</template></small></li>
                <li class="panel kpi"><span>On free trial</span><b>{{ ov.billing.trial }}</b><small>{{ ov.billing.expired }} paused after trial</small></li>
                <li class="panel kpi"><span>Live sites</span><b>{{ ov.sites.live }}</b><small>{{ ov.sites.new7 }} new this week · {{ ov.sites.offline }} offline</small></li>
                <li class="panel kpi"><span>People</span><b>{{ ov.people.total }}</b><small>{{ ov.people.new7 }} this week · {{ ov.people.new30 }} this month</small></li>
                <li class="panel kpi"><span>Custom domains</span><b>{{ ov.domains.active }}</b><small>{{ ov.domains.pending }} waiting · {{ ov.domains.bought }} bought through Slate</small></li>
                <li class="panel kpi"><NuxtLink to="/admin/support" class="kpi-link"><span>Support waiting</span><b>{{ ov.support.open }}</b><small>{{ ov.support.open ? 'Reply in Support' : 'All answered' }}</small></NuxtLink></li>
                <li class="panel kpi"><span>Activity this week</span><b>{{ ov.activity.replies7 }}</b><small>form replies · {{ ov.activity.published7 }} pages published</small></li>
            </ul>

            <div v-if="ov" class="dash">
                <section class="panel box" aria-labelledby="su-h">
                    <h2 id="su-h">Sign-ups, last 30 days</h2>
                    <div class="bars" role="img" :aria-label="`${ov.people.new30} sign-ups in the last 30 days`">
                        <span v-for="d in ov.signups" :key="d.day" class="bar" :style="{ height: `${Math.max(3, (d.n / maxSignup) * 100)}%` }" :class="{ zero: !d.n }" :title="`${new Date(d.day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${d.n}`" />
                    </div>
                    <div class="bar-axis muted"><span>{{ new Date(ov.signups[0]!.day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }}</span><span>Today</span></div>
                </section>

                <section class="panel box" aria-labelledby="pl-h">
                    <h2 id="pl-h">Plans</h2>
                    <ul class="plan-bars">
                        <li v-for="r in planBars" :key="r.label"><span class="pb-label">{{ r.label }}</span><span class="pb-track"><span class="pb-fill" :class="r.cls" :style="{ width: `${r.pct}%` }" /></span><b>{{ r.n }}</b></li>
                    </ul>
                    <p v-if="ov.billing.cancelling || ov.billing.pastDue" class="muted small">{{ ov.billing.cancelling }} cancelling at period end · {{ ov.billing.pastDue }} with a failed payment</p>
                </section>

                <section class="panel box" aria-labelledby="at-h">
                    <h2 id="at-h">Needs your attention</h2>
                    <ul v-if="ov.attention.length" class="attn">
                        <li v-for="(a, i) in ov.attention" :key="i" :class="`k-${a.kind}`">
                            <NuxtLink v-if="a.link" :to="a.link" class="attn-link"><b>{{ a.text }}</b></NuxtLink>
                            <b v-else>{{ a.text }}</b>
                            <span class="muted">{{ a.detail }}</span>
                        </li>
                    </ul>
                    <p v-else class="muted">Nothing right now.</p>
                </section>

                <section class="panel box" aria-labelledby="nu-h">
                    <h2 id="nu-h">Newest sign-ups</h2>
                    <ul class="attn">
                        <li v-for="u in ov.recentUsers" :key="u.email">
                            <span class="nu-row"><b>{{ u.name }}</b><span class="muted small">{{ formatWhen(u.createdAt) }}</span></span>
                            <span class="muted">{{ u.email }}<template v-if="u.siteName"> · <NuxtLink v-if="u.siteId" :to="`/sites/${u.siteId}`">{{ u.siteName }}</NuxtLink><template v-else>{{ u.siteName }}</template></template></span>
                        </li>
                    </ul>
                </section>
            </div>

            <section class="panel box" aria-labelledby="ri-h">
                <div class="ri-head">
                    <h2 id="ri-h">Registered interest <span class="muted">{{ interest.length }}</span></h2>
                    <span class="row">
                        <NuxtLink v-if="comingSoon" class="btn btn-ghost btn-sm" to="/">See the coming-soon page</NuxtLink>
                        <a v-if="interest.length" class="btn btn-ghost btn-sm" href="/api/admin/interest?format=csv" download>Download CSV</a>
                    </span>
                </div>
                <p class="muted small">{{ comingSoon ? 'The home page is showing “coming soon”. People who leave their email appear here, and you get an email for each one.' : 'The full home page is live, so no new sign-ups come in here.' }}</p>
                <ul v-if="interest.length" class="attn">
                    <li v-for="p in interestShown" :key="p.id">
                        <span class="nu-row"><b>{{ p.name ?? p.email }}</b><span class="row"><span class="muted small">{{ formatWhen(p.createdAt) }}</span><button class="btn btn-plain btn-sm" type="button" :aria-label="`Remove ${p.email}`" @click="removeInterest(p.id)">Remove</button></span></span>
                        <span class="muted"><template v-if="p.name">{{ p.email }}</template><template v-if="p.business">{{ p.name ? ' · ' : '' }}{{ p.business }}</template></span>
                    </li>
                </ul>
                <button v-if="interest.length > 8" class="btn btn-plain btn-sm" type="button" @click="showAllInterest = !showAllInterest">{{ showAllInterest ? 'Show fewer' : `Show all ${interest.length}` }}</button>
                <p v-if="!interest.length" class="muted">No one yet.</p>
                <div v-if="comingSoon" class="link-box">
                    <b>Let someone sign up before launch</b>
                    <p class="muted small">Makes a private link to the sign-up form. It works for 7 days, for anyone who has it. Use it to try sign-up yourself or for early testers.</p>
                    <button v-if="!signupLink" class="btn btn-ghost btn-sm" type="button" :disabled="linkBusy" @click="makeSignupLink">{{ linkBusy ? 'Making…' : 'Make a sign-up link' }}</button>
                    <div v-else class="link-row">
                        <input class="inp" type="text" readonly :value="signupLink.url" aria-label="Private sign-up link" @focus="($event.target as HTMLInputElement).select()">
                        <button class="btn btn-ghost btn-sm" type="button" @click="copyLink">{{ linkCopied ? 'Copied' : 'Copy' }}</button>
                        <span class="muted small">Works until {{ new Date(signupLink.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }}</span>
                    </div>
                </div>
            </section>


            <AdminCosts />

            <!-- Hand a site over to the business it's for -->
            <div v-if="handing" class="back" @click.self="closeDialogs">
                <form class="dlg panel" role="dialog" aria-modal="true" aria-labelledby="ho-h" @submit.prevent="handOver">
                    <template v-if="!hand.done">
                        <h2 id="ho-h">Hand over {{ handing.name }}</h2>
                        <p class="muted">They become its owner and pay for it, starting with the 14-day free trial. You stay on the site as an admin until you remove yourself.</p>
                        <label class="fld"><span>Their name</span><input v-model="hand.name" class="inp" required autocomplete="off"></label>
                        <label class="fld"><span>Their email</span><input v-model="hand.email" class="inp" type="email" required autocomplete="off"></label>
                        <label class="check"><input v-model="hand.goLive" type="checkbox"> Take off the preview strip and let Google find the pages</label>
                        <p v-if="hand.error" class="err" role="alert">{{ hand.error }}</p>
                        <div class="dlg-btns">
                            <button class="btn btn-ghost" type="button" @click="closeDialogs">Cancel</button>
                            <button class="btn btn-dark" type="submit" :disabled="hand.busy">{{ hand.busy ? 'Handing over…' : 'Hand over' }}</button>
                        </div>
                        <p class="own-note muted small">Is this your own site? <button class="linkish" type="button" :disabled="hand.busy" @click="markPersonal">Keep it as mine and stop offering Hand over</button></p>
                    </template>
                    <template v-else>
                        <h2 id="ho-h">{{ handing.name }} is theirs</h2>
                        <p v-if="hand.done.existing">They already have a Slate account, so there’s no login link. They’ll see the site when they next log in.</p>
                        <template v-else>
                            <p>{{ hand.done.emailed ? 'We’ve emailed them a link to choose a password (it works once and lasts 7 days). Here it is to send another way too:' : 'The email didn’t send. Send them this link to choose a password (it works once and lasts 7 days):' }}</p>
                            <div class="link-row">
                                <input class="inp" :value="hand.done.link ?? ''" readonly aria-label="Login link">
                                <button class="btn btn-ghost btn-sm" type="button" @click="copyHandLink">{{ handCopied ? 'Copied' : 'Copy' }}</button>
                            </div>
                        </template>
                        <p class="muted small">It also shows in Applications. Connect their domain from the site’s Domains page when they’re ready.</p>
                        <div class="dlg-btns"><button class="btn btn-dark" type="button" @click="closeDialogs">Done</button></div>
                    </template>
                </form>
            </div>

            <!-- Delete a site -->
            <div v-if="deleting" class="back" @click.self="closeDialogs">
                <form class="dlg panel" role="dialog" aria-modal="true" aria-labelledby="del-h" @submit.prevent="deleteSite">
                    <h2 id="del-h">Delete {{ deleting.name }}?</h2>
                    <p class="muted">It goes offline for everyone straight away. You can restore it from this list (under Show deleted) for 30 days, then it’s gone for good.</p>
                    <label class="fld"><span>Type <b>{{ deleting.name }}</b> to confirm</span><input v-model="del.confirm" class="inp" autocomplete="off" required></label>
                    <p v-if="del.error" class="err" role="alert">{{ del.error }}</p>
                    <div class="dlg-btns">
                        <button class="btn btn-ghost" type="button" @click="closeDialogs">Cancel</button>
                        <button class="btn btn-danger" type="submit" :disabled="del.busy || del.confirm.trim().toLowerCase() !== deleting.name.trim().toLowerCase()">{{ del.busy ? 'Deleting…' : 'Delete site' }}</button>
                    </div>
                </form>
            </div>

            <!-- Delete a deleted site for good -->
            <div v-if="purging" class="back" @click.self="closeDialogs">
                <form class="dlg panel" role="dialog" aria-modal="true" aria-labelledby="purge-h" @submit.prevent="purgeSite">
                    <h2 id="purge-h">Delete {{ purging.name }} for good?</h2>
                    <p class="muted">Its pages, pictures, forms and replies, members and domains are removed now. You can’t restore it after this.</p>
                    <label class="fld"><span>Type <b>{{ purging.name }}</b> to confirm</span><input v-model="purge.confirm" class="inp" autocomplete="off" required></label>
                    <p v-if="purge.error" class="err" role="alert">{{ purge.error }}</p>
                    <div class="dlg-btns">
                        <button class="btn btn-ghost" type="button" @click="closeDialogs">Cancel</button>
                        <button class="btn btn-danger" type="submit" :disabled="purge.busy || purge.confirm.trim().toLowerCase() !== purging.name.trim().toLowerCase()">{{ purge.busy ? 'Deleting…' : 'Delete for good' }}</button>
                    </div>
                </form>
            </div>
        </main>
    </div>
</template>

<style scoped>
.top { align-items: center; background: var(--white); border-bottom: 1px solid var(--line); display: flex; gap: 14px; padding: 14px 24px; }
.home-link { text-decoration: none; }
.tag { background: var(--lichen); border-radius: 999px; color: var(--quarry); font-size: 12px; font-weight: 700; padding: 3px 10px; }
.spacer { flex: 1; }
.who { color: var(--text-muted); font-size: 14px; }
.wrap { display: flex; flex-direction: column; gap: 20px; margin: 0 auto; max-width: 1200px; padding: 32px 40px 56px; }
/* Lines up with the logo in the top bar (.mk-wrap) */
@media (max-width: 600px) { .wrap { padding-left: 16px; padding-right: 16px; } }
.head { display: flex; flex-direction: column; gap: 6px; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
.big { font-size: 15px; margin: 0; }
.search { flex: 1 1 220px; max-width: 360px; }
.filters { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.filter { flex: none; }
.filter select { cursor: pointer; max-width: 210px; padding-right: 32px; width: auto; }
.filter.set select { border-color: var(--quarry); box-shadow: inset 0 0 0 1px var(--quarry); font-weight: 600; }
.filter-sum { flex-basis: 100%; font-size: 14px; margin: 0; }
.linkish { background: none; border: 0; color: var(--heather); cursor: pointer; font: inherit; font-weight: 600; padding: 0; text-decoration: underline; }
@media (max-width: 640px) { .filter { flex: 1 1 calc(50% - 4px); min-width: 0; } .filter select { max-width: none; width: 100%; } }
.scroll { overflow-x: auto; }
.site { align-items: center; display: flex; gap: 12px; }
.badge { align-items: center; background: var(--heather); border-radius: var(--radius); color: var(--white); display: flex; flex: none; font-weight: 800; height: 34px; justify-content: center; width: 34px; }
.site-text { display: flex; flex-direction: column; gap: 2px; }
.rl { color: var(--quarry); font-weight: 700; text-decoration: none; }
.rl:hover { text-decoration: underline; }
.actions { width: 1%; }
/* Billing and Open side by side with room between them, never wrapping onto two lines */
.row-actions { align-items: center; display: flex; gap: 8px; justify-content: flex-end; }
.row-actions .btn { gap: 6px; white-space: nowrap; }
.icon-btn { justify-content: center; min-width: 34px; padding-left: 0; padding-right: 0; }
.del-btn:hover { color: var(--danger); }
.back { align-items: center; background: rgb(20 24 33 / 45%); display: flex; inset: 0; justify-content: center; padding: 16px; position: fixed; z-index: 50; }
.dlg { border-radius: 14px; display: flex; flex-direction: column; gap: 14px; max-height: 90vh; max-width: 480px; overflow: auto; padding: 22px 24px 24px; width: 100%; }
.dlg h2 { font-size: 20px; }
.dlg p { margin: 0; }
.fld { display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 600; }
.check { align-items: center; display: flex; gap: 8px; font-size: 14px; }
.err { color: var(--danger); font-size: 14px; }
.dlg-btns { display: flex; gap: 8px; justify-content: flex-end; margin-top: 4px; }
.btn-danger { background: var(--danger); color: var(--white); }
.btn-danger:disabled { opacity: .5; }
.phone-only { display: none; }
/* Phones: each site is a card (name and status, owner and plan, pages and date, then the buttons full width) instead of a table to scroll sideways */
@media (max-width: 760px) {
    .tbl thead { display: none; }
    .tbl, .tbl tbody { display: block; min-width: 0; }
    .tbl .site-row { border-bottom: 1px solid var(--line-soft); display: grid; gap: 10px 12px; grid-template-areas: 'site site' 'owner plan' 'pages created' 'act act'; grid-template-columns: minmax(0, 1fr) auto; padding: 16px; }
    .tbl .site-row td { border: 0; display: block; padding: 0; width: auto; }
    .c-site { grid-area: site; }
    .c-owner { grid-area: owner; min-width: 0; overflow-wrap: anywhere; }
    .c-plan { align-self: start; grid-area: plan; }
    .c-pages { font-size: 14px; grid-area: pages; }
    .c-created { font-size: 14px; grid-area: created; text-align: right; }
    .tbl .site-row .actions { grid-area: act; }
    .row-actions .btn { flex: 1; justify-content: center; min-height: 42px; }
    .icon-btn { padding: 0 12px; }
    .icon-btn svg { display: none; }
    .phone-only { display: inline; }
}
.name-row { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.flag.green { background: #e3f1e6; color: #1d6b34; }
.flag.amber { background: #fdf2dc; color: #8a5a00; }
.flag.red { background: #fbeceb; color: #b3261e; }
.flag.purple { background: #e8e6f3; color: var(--heather); }
.flag.grey { background: var(--mist); color: var(--text-muted); }
.flag { background: var(--mist); border-radius: 999px; color: var(--text-muted); font-size: 12px; font-weight: 700; padding: 2px 8px; }
tr.deleted td { opacity: .75; }
/* Seven numbers as an even 4 × 2 grid: revenue is the wide headline tile, so no row is left half empty */
.kpis { display: grid; gap: 14px; grid-template-columns: repeat(4, minmax(0, 1fr)); list-style: none; margin: 0; padding: 0; }
.kpi.hi { grid-column: span 2; justify-content: center; }
.kpi.hi b { font-size: 44px; }
.kpi { display: flex; flex-direction: column; gap: 4px; padding: 18px 20px; }
.kpi span { color: var(--text-muted); font-size: 13px; font-weight: 700; }
.kpi b { font-size: 30px; font-weight: 800; letter-spacing: -.03em; line-height: 1.1; }
.kpi small { color: var(--text-body); font-size: 13px; }
.kpi.hi { background: var(--quarry); color: var(--white); }
.kpi.hi span, .kpi.hi small { color: #c3c8d1; }
.ri-head { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between; }
.ri-head .row, .nu-row .row { align-items: center; display: inline-flex; gap: 8px; }
.dash { display: grid; gap: 20px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.box { display: flex; flex-direction: column; gap: 14px; padding: 18px 20px; }
h2 { font-size: 17px; margin: 0; }
.bars { align-items: flex-end; display: flex; gap: 3px; height: 120px; }
.bar { background: var(--quarry); border-radius: 3px 3px 0 0; flex: 1; min-width: 3px; }
.bar.zero { background: var(--mist); }
.bar-axis { display: flex; font-size: 12px; justify-content: space-between; }
.plan-bars { display: flex; flex-direction: column; gap: 10px; list-style: none; margin: 0; padding: 0; }
.plan-bars li { align-items: center; display: grid; gap: 10px; grid-template-columns: 150px 1fr 36px; }
.plan-bars b { text-align: right; }
.pb-label { font-size: 14px; }
.pb-track { background: var(--mist); border-radius: 999px; height: 10px; overflow: hidden; }
.pb-fill { background: var(--quarry); border-radius: 999px; display: block; height: 100%; }
.pb-fill.trial { background: #8a94a8; }
.pb-fill.business { background: var(--lichen); }
.pb-fill.studio { background: #5b5773; }
.pb-fill.expired { background: #e3b2ac; }
.attn { display: flex; flex-direction: column; list-style: none; margin: 0; padding: 0; }
.attn li { border-top: 1px solid var(--line-soft); display: flex; flex-direction: column; gap: 2px; padding: 10px 0; }
.attn li:first-child { border-top: 0; padding-top: 0; }
.nu-row { display: flex; gap: 10px; justify-content: space-between; }
.small { font-size: 13px; }
.list-head { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; margin-top: 8px; }
.seg { background: var(--mist); border-radius: var(--radius-lg); display: inline-flex; flex-wrap: wrap; gap: 2px; padding: 3px; }
.seg button { background: transparent; border: 0; border-radius: var(--radius); color: var(--text-body); cursor: pointer; font: inherit; font-size: 14px; font-weight: 600; height: 32px; padding: 0 12px; }
.seg button.on { background: var(--white); box-shadow: 0 1px 2px rgb(46 52 69 / 15%); color: var(--quarry); }
.seg .n { color: var(--text-muted); font-weight: 500; margin-left: 2px; }
.plan-tag { background: var(--mist); border-radius: 999px; font-size: 12px; font-weight: 700; padding: 3px 9px; white-space: nowrap; }
.plan-tag.active { background: #e8f3ec; color: var(--ok-text); }
.plan-tag.trial { background: #eef1f7; color: #3b4a6b; }
.plan-tag.expired, .plan-tag.past_due { background: #fbeceb; color: var(--danger); }
@media (max-width: 1000px) { .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 480px) { .kpis { grid-template-columns: minmax(0, 1fr); } .kpi.hi { grid-column: auto; } }
@media (max-width: 900px) { .dash { grid-template-columns: minmax(0, 1fr); } .plan-bars li { grid-template-columns: 110px 1fr 30px; } }
.kpi-link { color: inherit; display: flex; flex-direction: column; gap: 4px; text-decoration: none; }
.attn-link { color: var(--quarry); text-decoration: none; }
.attn-link:hover { text-decoration: underline; }
.attn .k-p1 b { color: var(--danger); }
.link-box { border-top: 1px solid var(--line-soft); display: flex; flex-direction: column; gap: 8px; margin-top: 8px; padding-top: 14px; }
.link-box p { margin: 0; }
.link-box .btn { align-self: flex-start; }
.link-row { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.link-row .inp { flex: 1 1 280px; font-size: 13px; min-width: 0; }
.own-note { margin: 14px 0 0; }
.own-note .linkish { background: none; border: 0; padding: 0; font: inherit; color: inherit; text-decoration: underline; cursor: pointer; }
</style>
