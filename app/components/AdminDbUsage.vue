<script setup lang="ts">
// Admin dashboard: what the Neon database is costing this month (an estimate at Neon's list prices), with a limit to warn past.
interface Answer { setUp: boolean, usage: NeonUsageSummary | null, budget: number }
const { data, error: loadError, refresh, pending } = useAsyncData('admin-db-usage', () => $fetch<Answer>('/api/admin/db-usage'), { server: false, lazy: true })
const usage = computed(() => data.value?.usage ?? null)
const budget = computed(() => data.value?.budget ?? 0)

const money = (n: number) => `$${n < 10 ? n.toFixed(2) : n.toFixed(0)}`
const num = (n: number, dp = 1) => n.toLocaleString('en-GB', { maximumFractionDigits: dp })
const level = computed(() => {
    const u = usage.value
    if (!u || !budget.value) return ''
    if (u.total.cost >= budget.value) return 'over'
    return u.projected > budget.value ? 'heading' : ''
})
const pct = (used: number, limit: number) => `${Math.min(100, Math.max(used > 0 ? 2 : 0, (used / limit) * 100))}%`
const loadMessage = computed(() => (loadError.value as { data?: { statusMessage?: string } } | null)?.data?.statusMessage ?? 'Couldn’t reach Neon. Try again in a minute.')

// The limit
const editing = ref(false)
const amount = ref('')
const busy = ref(false)
const saveError = ref('')
function startEdit() {
    amount.value = budget.value ? String(budget.value) : ''
    saveError.value = ''
    editing.value = true
    nextTick(() => document.getElementById('db-budget')?.focus())
}
async function saveBudget() {
    busy.value = true
    saveError.value = ''
    try {
        const r = await $fetch<{ budget: number }>('/api/admin/db-usage/budget', { method: 'PUT', body: { amount: amount.value.trim() === '' ? 0 : Number(amount.value.replace(/^\$/, '')) } })
        if (data.value) data.value = { ...data.value, budget: r.budget }
        editing.value = false
    } catch (err) {
        saveError.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t save it. Try again.'
    } finally {
        busy.value = false
    }
}
async function reload() {
    data.value = await $fetch<Answer>('/api/admin/db-usage', { query: { fresh: '1' } }).catch(() => data.value)
}
</script>

<template>
    <section class="panel db" :class="level" aria-labelledby="db-h">
        <div class="db-top">
            <h2 id="db-h">Database · Neon</h2>
            <button v-if="usage" type="button" class="btn btn-ghost btn-sm" :disabled="pending" @click="reload">Check again</button>
        </div>
        <p v-if="!data && !loadError" class="muted">Asking Neon…</p>
        <p v-else-if="loadError" class="muted">{{ loadMessage }} <button type="button" class="linkish" @click="refresh()">Try again</button></p>
        <p v-else-if="data && !data.setUp" class="muted">Add a Neon API key to see what the database costs: make one in Neon’s console (Account settings › API keys). Then, in the Terminal app in the Slate folder, run <code>npx wrangler secret put NUXT_NEON_API_KEY</code> and paste the key when it asks. Reload this page once it’s saved.</p>
        <template v-else-if="usage">
            <div class="db-main">
                <p class="spend"><b>{{ money(usage.total.cost) }}</b> so far · on track for about <b>{{ money(usage.projected) }}</b></p>
                <p v-if="level === 'over'" class="warn">That’s past your {{ money(budget) }} limit. See where it’s going in Neon’s console under Monitoring.</p>
                <p v-else-if="level === 'heading'" class="warn">At this rate it will pass your {{ money(budget) }} limit this month.</p>
            </div>
            <ul class="meters">
                <li v-if="budget" :class="{ past: usage.total.cost >= budget }">
                    <span class="m-label"><span>Spent so far</span><span>{{ money(usage.total.cost) }} of {{ money(budget) }}</span></span>
                    <span class="m-bar"><span :style="{ width: pct(usage.total.cost, budget) }" /></span>
                </li>
                <li v-if="budget" :class="{ past: usage.projected > budget }">
                    <span class="m-label"><span>On track for</span><span>{{ money(usage.projected) }} of {{ money(budget) }}</span></span>
                    <span class="m-bar"><span :style="{ width: pct(usage.projected, budget) }" /></span>
                </li>
                <li :class="{ past: usage.total.transferGb > NEON_FREE_TRANSFER_GB }">
                    <span class="m-label"><span>Data sent out</span><span>{{ num(usage.total.transferGb, 2) }} of {{ NEON_FREE_TRANSFER_GB }} GB free</span></span>
                    <span class="m-bar"><span :style="{ width: pct(usage.total.transferGb, NEON_FREE_TRANSFER_GB) }" /></span>
                </li>
            </ul>
            <p class="db-nums"><b>{{ num(usage.total.computeHours) }}</b> compute hours · <b>{{ num(usage.total.storageGbMonths, 2) }}</b> GB-months stored</p>
            <details v-if="usage.projects.length > 1" class="db-projects">
                <summary>By project</summary>
                <ul>
                    <li v-for="p in usage.projects" :key="p.id"><span>{{ p.name }}</span><span>{{ money(p.cost) }} · {{ num(p.computeHours) }} h</span></li>
                </ul>
            </details>
            <details class="how"><summary>How this is worked out</summary><p class="muted small">An estimate at Neon’s {{ usage.plan === 'scale' ? 'Scale' : 'Launch' }} prices, updated every half hour. Neon’s Billing page has the real figure.</p></details>
        </template>
        <div v-if="data?.setUp" class="db-limit">
            <template v-if="!editing">
                <span class="muted">{{ budget ? `Warns past ${money(budget)} a month.` : 'No monthly limit set.' }}</span>
                <button type="button" class="linkish" @click="startEdit">{{ budget ? 'Change' : 'Set a limit' }}</button>
            </template>
            <form v-else class="db-form" @submit.prevent="saveBudget">
                <label for="db-budget">Warn me past ($ a month)</label>
                <input id="db-budget" v-model="amount" class="input" inputmode="decimal" placeholder="20">
                <button type="submit" class="btn btn-primary btn-sm" :disabled="busy">Save</button>
                <button type="button" class="btn btn-ghost btn-sm" @click="editing = false">Cancel</button>
                <p v-if="saveError" class="err" role="alert">{{ saveError }}</p>
            </form>
        </div>
    </section>
</template>

<style scoped>
.db { display: flex; flex-direction: column; gap: 12px; margin-top: 16px; padding: 18px 20px; }
.db.heading { box-shadow: 0 0 0 2px var(--lichen); }
.db.heading .warn { color: var(--warn-text); }
.db.over { box-shadow: 0 0 0 2px var(--danger); }
.db-top { align-items: center; display: flex; gap: 12px; justify-content: space-between; }
.db h2 { font-size: 18px; margin: 0; }
.db p { margin: 0; }
.spend { font-size: 17px; }
.spend b { font-size: 26px; font-weight: 800; letter-spacing: -.02em; }
.warn { color: var(--danger); font-weight: 600; margin-top: 4px !important; }
.db-nums { color: var(--text-muted); font-size: 14px; }
.db-nums b { color: var(--quarry); }
.meters { display: flex; flex-direction: column; gap: 10px; list-style: none; margin: 0; padding: 0; }
.m-label { display: flex; font-size: 14px; gap: 12px; justify-content: space-between; margin-bottom: 4px; }
.m-label span:last-child { color: var(--text-muted); font-variant-numeric: tabular-nums; }
.m-bar { background: var(--mist); border-radius: 999px; display: block; height: 8px; overflow: hidden; }
.m-bar span { background: var(--quarry); border-radius: 999px; display: block; height: 100%; }
.past .m-bar span { background: var(--danger); }
.db-projects summary { cursor: pointer; font-weight: 600; }
.db-projects ul { display: flex; flex-direction: column; gap: 4px; list-style: none; margin: 8px 0 0; padding: 0; }
.db-projects li { display: flex; gap: 12px; justify-content: space-between; }
.db-limit { align-items: center; border-top: 1px solid var(--line); display: flex; flex-wrap: wrap; gap: 8px; padding-top: 12px; }
.db-form { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.db-form .input { width: 100px; }
.linkish { background: none; border: 0; color: var(--heather); cursor: pointer; font: inherit; font-weight: 600; padding: 0; text-decoration: underline; }
.small { font-size: 13px; }
.err { color: var(--danger); flex-basis: 100%; }
code { background: var(--mist); border-radius: 4px; font-size: 13px; padding: 1px 5px; }
.how summary { color: var(--text-muted); cursor: pointer; font-size: 13px; font-weight: 600; }
.how p { margin-top: 6px; }
</style>
