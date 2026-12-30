<script setup lang="ts">
// Admin dashboard: the running-costs row. Neon (the database), Cloudflare (hosting and client domains) and Resend (email).
interface Answer {
    resend: { setUp: boolean, usage: ResendUsageSummary | null, error: string }
    cloudflare: { setUp: boolean, card: { usage: CloudflareUsageSummary, analytics: 'ok' | 'no-token' | 'denied' } | null, error: string }
}
const { data, error: loadError, pending, refresh } = useAsyncData('admin-costs', () => $fetch<Answer>('/api/admin/costs'), { server: false, lazy: true })
async function reload() {
    data.value = await $fetch<Answer>('/api/admin/costs', { query: { fresh: '1' } }).catch(() => data.value)
}

const P = CLOUDFLARE_PRICES
const money = (n: number) => `$${n < 10 ? n.toFixed(2) : n.toFixed(0)}`
const count = (n: number) => n >= 1e6 ? `${(n / 1e6).toLocaleString('en-GB', { maximumFractionDigits: 1 })}M` : n.toLocaleString('en-GB', { maximumFractionDigits: 0 })
const pct = (used: number, limit: number) => `${Math.min(100, Math.max(used > 0 ? 2 : 0, (used / limit) * 100))}%`
const when = (iso: string) => iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''

const cf = computed(() => data.value?.cloudflare.card?.usage ?? null)
const cfRows = computed(() => {
    const u = cf.value
    if (!u) return []
    const rows = [{ label: 'Client domains', used: u.hostnames, limit: P.hostnames.included, show: `${u.hostnames} of ${P.hostnames.included}` }]
    if (u.requests !== null) rows.push({ label: 'Site visits (requests)', used: u.requests, limit: P.requests.included, show: `${count(u.requests)} of ${count(P.requests.included)}` })
    if (u.cpuMs !== null) rows.push({ label: 'Processing time', used: u.cpuMs, limit: P.cpuMs.included, show: `${count(u.cpuMs)} of ${count(P.cpuMs.included)} ms` })
    if (u.storageGb !== null) rows.push({ label: 'Photos and files', used: u.storageGb, limit: P.storageGb.included, show: `${u.storageGb.toLocaleString('en-GB', { maximumFractionDigits: 2 })} of ${P.storageGb.included} GB` })
    if (u.classB !== null) rows.push({ label: 'File reads', used: u.classB, limit: P.classB.included, show: `${count(u.classB)} of ${count(P.classB.included)}` })
    if (u.classA !== null) rows.push({ label: 'File writes', used: u.classA, limit: P.classA.included, show: `${count(u.classA)} of ${count(P.classA.included)}` })
    return rows
})
const re = computed(() => data.value?.resend.usage ?? null)
const reLevel = computed(() => (re.value ? quotaLevel(re.value.daily) || quotaLevel(re.value.monthly) : ''))
</script>

<template>
    <div class="costs">
        <AdminDbUsage />

        <section class="panel cost" :class="{ heading: cf && cf.projectedExtra > 0 }" aria-labelledby="cf-h">
            <div class="cost-top">
                <h2 id="cf-h">Hosting · Cloudflare</h2>
                <button v-if="cf" type="button" class="btn btn-ghost btn-sm" :disabled="pending" @click="reload">Check again</button>
            </div>
            <p v-if="!data && !loadError" class="muted">Asking Cloudflare…</p>
            <p v-else-if="loadError" class="muted">Couldn’t load running costs. <button type="button" class="linkish" @click="refresh()">Try again</button></p>
            <p v-else-if="data?.cloudflare.error" class="muted">{{ data.cloudflare.error }}</p>
            <p v-else-if="data && !data.cloudflare.setUp" class="muted">Cloudflare isn’t set up on this server.</p>
            <template v-else-if="cf">
                <p class="spend"><b>{{ money(cf.extra) }}</b> on top of your plan<template v-if="cf.projectedExtra > cf.extra"> · on track for about <b>{{ money(cf.projectedExtra) }}</b></template></p>
                <ul class="meters">
                    <li v-for="r in cfRows" :key="r.label" :class="{ past: r.used > r.limit }">
                        <span class="m-label"><span>{{ r.label }}</span><span>{{ r.show }}</span></span>
                        <span class="m-bar"><span :style="{ width: pct(r.used, r.limit) }" /></span>
                    </li>
                </ul>
                <p v-if="data?.cloudflare.card?.analytics === 'no-token'" class="muted small">To see visits and file storage too, make a Cloudflare API token with <b>Account Analytics: Read</b> (My Profile › API Tokens › Create token › Custom). Then, in the Terminal app in the Slate folder, run <code>npx wrangler secret put NUXT_CLOUDFLARE_ANALYTICS_TOKEN</code> and paste it when it asks.</p>
                <p v-else-if="data?.cloudflare.card?.analytics === 'denied'" class="muted small">Cloudflare refused the analytics token. Check it has Account Analytics: Read for Slate’s account, or make a new one and set it again.</p>
                <details class="how"><summary>How this is worked out</summary><p class="muted small">Each bar is what your plan includes. Each client domain past {{ P.hostnames.included }} is {{ money(P.hostnames.each) }} a month. An estimate at Cloudflare’s list prices, updated every half hour; Cloudflare’s Billing page has the real figure.</p></details>
            </template>
        </section>

        <section class="panel cost" :class="reLevel === 'full' ? 'over' : reLevel === 'near' ? 'heading' : ''" aria-labelledby="re-h">
            <div class="cost-top">
                <h2 id="re-h">Email · Resend</h2>
                <button v-if="re" type="button" class="btn btn-ghost btn-sm" :disabled="pending" @click="reload">Check again</button>
            </div>
            <p v-if="!data && !loadError" class="muted">Asking Resend…</p>
            <p v-else-if="loadError" class="muted">Couldn’t load running costs. <button type="button" class="linkish" @click="refresh()">Try again</button></p>
            <p v-else-if="data?.resend.error" class="muted">{{ data.resend.error }}</p>
            <p v-else-if="data && !data.resend.setUp" class="muted">Resend isn’t set up on this server.</p>
            <template v-else-if="re">
                <p class="spend"><b>{{ count(re.monthly.used) }}</b> emails sent<template v-if="re.monthly.limit"> of {{ count(re.monthly.limit) }}</template></p>
                <p v-if="reLevel === 'full'" class="warn">Resend has stopped sending until the limit resets: password resets, form replies and receipts won’t arrive. Move to a paid Resend plan to send more.</p>
                <p v-else-if="reLevel === 'near'" class="warn">Nearly at Resend’s free limit. Past it, email stops until it resets.</p>
                <ul class="meters">
                    <li v-if="re.daily.limit" :class="{ past: re.daily.used >= re.daily.limit }">
                        <span class="m-label"><span>Today</span><span>{{ re.daily.used }} of {{ re.daily.limit }}</span></span>
                        <span class="m-bar"><span :style="{ width: pct(re.daily.used, re.daily.limit) }" /></span>
                    </li>
                    <li v-if="re.monthly.limit" :class="{ past: re.monthly.used >= re.monthly.limit }">
                        <span class="m-label"><span>This month</span><span>{{ count(re.monthly.used) }} of {{ count(re.monthly.limit) }}</span></span>
                        <span class="m-bar"><span :style="{ width: pct(re.monthly.used, re.monthly.limit) }" /></span>
                    </li>
                </ul>
                <details class="how"><summary>How this is worked out</summary><p class="muted small">{{ re.daily.limit ? `Free plan: nothing to pay, but sending stops at the limit. The daily count resets at midnight UTC; the monthly one on ${when(re.monthly.resetsAt)}.` : `Your Resend plan has no daily cap. The monthly count resets on ${when(re.monthly.resetsAt)}.` }}</p></details>
            </template>
        </section>
    </div>
</template>

<style scoped>
.costs { align-items: start; display: grid; gap: 16px; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 16px; }
.costs :deep(.db) { margin-top: 0; }
.cost { display: flex; flex-direction: column; gap: 12px; padding: 18px 20px; }
.cost.heading { box-shadow: 0 0 0 2px var(--lichen); }
.cost.over { box-shadow: 0 0 0 2px var(--danger); }
.cost-top { align-items: center; display: flex; gap: 12px; justify-content: space-between; }
.cost h2 { font-size: 18px; margin: 0; }
.cost p { margin: 0; }
.spend { font-size: 17px; }
.how summary { color: var(--text-muted); cursor: pointer; font-size: 13px; font-weight: 600; }
.how p { margin-top: 6px; }
.spend b { font-size: 26px; font-weight: 800; letter-spacing: -.02em; }
.warn { color: var(--danger); font-weight: 600; }
.heading .warn { color: var(--warn-text); }
.meters { display: flex; flex-direction: column; gap: 10px; list-style: none; margin: 0; padding: 0; }
.m-label { display: flex; font-size: 14px; gap: 12px; justify-content: space-between; margin-bottom: 4px; }
.m-label span:last-child { color: var(--text-muted); font-variant-numeric: tabular-nums; }
.m-bar { background: var(--mist); border-radius: 999px; display: block; height: 8px; overflow: hidden; }
.m-bar span { background: var(--quarry); border-radius: 999px; display: block; height: 100%; }
.past .m-bar span { background: var(--danger); }
.small { font-size: 13px; }
.linkish { background: none; border: 0; color: var(--heather); cursor: pointer; font: inherit; font-weight: 600; padding: 0; text-decoration: underline; }
code { background: var(--mist); border-radius: 4px; font-size: 12px; padding: 1px 5px; word-break: break-all; }
@media (max-width: 1100px) { .costs { grid-template-columns: minmax(0, 1fr); } }
</style>
