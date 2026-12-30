<script setup lang="ts">
// Admin › Today: is everything running (the health line), what needs you, and four numbers. Platform admins only; the
// APIs refuse anyone else. Everything else lives in Clients, Inbox, Marketing and System
definePageMeta({ middleware: 'auth' })
const { me } = useMe()
if (!me.value?.isPlatformAdmin) await navigateTo(me.value?.sites[0] ? `/sites/${me.value.sites[0].id}` : '/')
useHead({ title: 'Today · Slate admin' })

const fetcher = useRequestFetch()
interface Overview {
    live: boolean
    sites: { live: number, new7: number }
    activity: { replies7: number, published7: number }
    attention: { kind: string, text: string, detail: string, link?: string }[]
}
const [{ data: ov }, { data: clients }] = await Promise.all([
    useAsyncData('admin-overview', () => fetcher<Overview>('/api/admin/overview')),
    useAsyncData('admin-clients-totals', () => fetcher<{ totals: { paying: number, monthlyPence: number, trial: number } }>('/api/admin/clients').then(r => ({ totals: r.totals })))
])
const counts = useAdminCounts()
// Dan's own reminders whose date has come (System › Health has them all)
interface Lists { due: Reminder[], upcoming: Reminder[] }
const { data: reminders } = useAsyncData('admin-reminders', () => $fetch<Lists>('/api/admin/reminders'), { server: false, lazy: true })
const adding = ref(false)
const doneBusy = ref('')
const doneError = ref('')
async function done(id: string) {
    doneBusy.value = id
    doneError.value = ''
    try {
        reminders.value = await $fetch<Lists>(`/api/admin/reminders/${id}`, { method: 'DELETE' })
    } catch {
        doneError.value = 'Couldn’t mark that done. Try again in a minute.'
    } finally {
        doneBusy.value = ''
    }
}
function added(lists: Lists) {
    reminders.value = lists
    adding.value = false
}
// The health line covers errors, backups and domains, so they're left out here
const HEALTH_KINDS = ['errors', 'backup', 'domain-order', 'domain']
// A reminder has its id, for the Done button
interface Need { kind: string, text: string, detail: string, link?: string, id?: string }
const needs = computed<Need[]>(() => [
    ...(reminders.value?.due ?? []).map(r => ({ kind: 'reminder', id: r.id, text: r.text, detail: '', link: r.link || undefined })),
    ...(counts.value.applications ? [{ kind: 'application', text: `${counts.value.applications} new ${counts.value.applications === 1 ? 'application' : 'applications'}`, detail: 'Read them and set up the ones you’ll build', link: '/admin/applications' }] : []),
    ...(ov.value?.attention ?? []).filter(a => !HEALTH_KINDS.includes(a.kind)),
    ...(counts.value.reviews ? [{ kind: 'review', text: `${counts.value.reviews} ${counts.value.reviews === 1 ? 'review' : 'reviews'} to look at`, detail: 'Choose which go on slatecms.co.uk', link: '/admin/reviews' }] : [])
])
const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
</script>

<template>
    <div class="admin">
        <AdminHeader />

        <main class="wrap">
            <div class="head">
                <h1>Today</h1>
                <p class="muted">{{ today }}<template v-if="ov && !ov.live"> · Payments are in Stripe test mode, so money here is test money</template></p>
            </div>

            <AdminHealthLine />

            <section class="panel box" aria-labelledby="needs-h">
                <div class="needs-top">
                    <h2 id="needs-h">Needs you</h2>
                    <button v-if="!adding" type="button" class="btn btn-plain btn-sm" @click="adding = true">Add a reminder</button>
                </div>
                <AdminReminderForm v-if="adding" @saved="added" @cancel="adding = false" />
                <ul v-if="needs.length" class="attn">
                    <li v-for="(a, i) in needs" :key="a.id ?? i" :class="`k-${a.kind}`">
                        <div class="attn-text">
                            <NuxtLink v-if="a.link" :to="a.link" :external="!a.link.startsWith('/')" :target="a.link.startsWith('/') ? undefined : '_blank'" class="attn-link"><b>{{ a.text }}</b></NuxtLink>
                            <b v-else>{{ a.text }}</b>
                            <span v-if="a.detail" class="muted">{{ a.detail }}</span>
                        </div>
                        <button v-if="a.id" type="button" class="btn btn-ghost btn-sm" :disabled="doneBusy === a.id" @click="done(a.id!)">Done</button>
                    </li>
                </ul>
                <p v-else class="muted">Nothing right now.</p>
                <p v-if="doneError" class="error-box">{{ doneError }}</p>
            </section>

            <ul v-if="ov && clients" class="kpis" aria-label="Key numbers">
                <li><NuxtLink to="/admin/clients" class="panel kpi"><span>Paying clients</span><b>{{ clients.totals.paying }}</b><small>{{ clients.totals.trial }} on trial</small></NuxtLink></li>
                <li><NuxtLink to="/admin/clients" class="panel kpi"><span>Coming in a month</span><b>{{ formatPence(clients.totals.monthlyPence) }}</b><small>Yearly prices count as a twelfth</small></NuxtLink></li>
                <li><NuxtLink to="/admin/clients" class="panel kpi"><span>Live sites</span><b>{{ ov.sites.live }}</b><small>{{ ov.sites.new7 }} new this week</small></NuxtLink></li>
                <li><div class="panel kpi"><span>Form replies this week</span><b>{{ ov.activity.replies7 }}</b><small>{{ ov.activity.published7 }} pages published</small></div></li>
            </ul>
        </main>
    </div>
</template>

<style scoped>
.wrap { display: flex; flex-direction: column; gap: 20px; margin: 0 auto; max-width: 1200px; padding: 28px 40px 56px; }
@media (max-width: 600px) { .wrap { padding-left: 16px; padding-right: 16px; } }
.head { display: flex; flex-direction: column; gap: 6px; }
.head p { font-size: 15px; margin: 0; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
h2 { font-size: 17px; margin: 0; }
.box { display: flex; flex-direction: column; gap: 14px; padding: 18px 20px; }
.attn { display: flex; flex-direction: column; list-style: none; margin: 0; padding: 0; }
.needs-top { align-items: center; display: flex; gap: 12px; justify-content: space-between; }
.attn li { align-items: center; border-top: 1px solid var(--line-soft); display: flex; gap: 12px; justify-content: space-between; padding: 10px 0; }
.attn-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; overflow-wrap: anywhere; }
.attn li:first-child { border-top: 0; padding-top: 0; }
.attn-link { color: var(--quarry); text-decoration: none; }
.attn-link:hover { text-decoration: underline; }
.attn .k-p1 b { color: var(--danger); }
.kpis { display: grid; gap: 14px; grid-template-columns: repeat(4, minmax(0, 1fr)); list-style: none; margin: 0; padding: 0; }
.kpi { color: inherit; display: flex; flex-direction: column; gap: 4px; height: 100%; padding: 18px 20px; text-decoration: none; }
a.kpi:hover { border-color: var(--quarry); }
.kpi span { color: var(--text-muted); font-size: 13px; font-weight: 700; }
.kpi b { font-size: 30px; font-weight: 800; letter-spacing: -.03em; line-height: 1.1; }
.kpi small { color: var(--text-body); font-size: 13px; }
@media (max-width: 900px) { .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
