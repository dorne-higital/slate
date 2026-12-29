<script setup lang="ts">
// One client in Admin › Clients: their agreement (price, monthly or yearly, card or invoice, or free), what it includes
// and what they use, notes, one-off invoices and cancellations. Platform admins only (the API answers 404 to anyone else).
definePageMeta({ middleware: 'auth' })
const route = useRoute()
const { me } = useMe()
if (me.value && !me.value.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
const fetcher = useRequestFetch()
const errMsg = (err: unknown, fallback: string) => (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? fallback

interface InvoiceRow { id: string, siteId: string | null, siteName?: string | null, number: string | null, description: string, total: number, status: string, hostedUrl: string | null, pdfUrl: string | null, dueAt: string | null, createdAt: string }
interface Cancellation { id: string, siteId: string | null, siteName: string | null, name: string, email: string, reason: string, reasonLabel: string, comment: string | null, keptBy: string | null, endsAt: string | null, undoneAt: string | null, createdAt: string }
interface ClientDetail {
    siteId: string, name: string, address: string, client: { name: string, email: string } | null, status: string
    included: Included, ownIncluded: boolean, notes: string
    usage: { pages: number, forms: number, people: number, storageBytes: number, sites: number }
    otherSites: { id: string, name: string }[]
}
interface SiteBilling { site: { id: string, name: string }, billTo: { name: string, email: string, isPayer: boolean } | null, billing: BillingSummary, invoices: InvoiceRow[], cancellations: Cancellation[] }

const siteId = ref(String(route.params.siteId))
const chosen = ref<SiteBilling | null>(null)
const detail = ref<ClientDetail | null>(null)
const invoices = computed(() => chosen.value?.invoices ?? [])
async function loadDetail() {
    detail.value = await fetcher<ClientDetail>(`/api/admin/clients/${siteId.value}`).catch(() => null)
    if (!detail.value) return
    Object.assign(inc, detail.value.included)
    notes.value = detail.value.notes
}
async function loadSite() {
    const [billing] = await Promise.all([fetcher<SiteBilling>(`/api/admin/billing/sites/${siteId.value}`).catch(() => null), loadDetail()])
    chosen.value = billing
    if (!billing) return
    useHead({ title: `${billing.site.name} · Clients · Slate admin` })
    const a = chosen.value?.billing.agreed
    form.interval = a?.interval ?? 'month'
    form.pounds = a ? String(a.amount / 100) : ''
    form.collection = a?.collection ?? 'card'
    form.days = a?.daysUntilDue ?? 14
    form.firstOn = ''
    form.when = 'next'
    form.email = true
    endAsk.value = null
}
const statusName: Record<BillingStatus, string> = { comped: 'Slate covers it', trial: 'On free trial', active: 'Paying', past_due: 'Payment failed', expired: 'Paused' }
const pence = (pounds: string | number) => Math.round(Number(String(pounds).replace(/[£,\s]/g, '')) * 100)
const date = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

// ── Plan ──
const form = reactive({ interval: 'month' as BillingInterval, pounds: '', collection: 'card' as Collection, days: 14, firstOn: '', when: 'next' as 'next' | 'now', email: true })
const formFree = computed(() => form.pounds.trim() !== '' && pence(form.pounds) === 0)
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' })
const cb = computed(() => chosen.value?.billing)
// A paid plan is running (so a change can apply from the next payment or straight away)
const runningPaid = computed(() => !!cb.value && (cb.value.status === 'active' || cb.value.status === 'past_due') && !!cb.value.agreed && !cb.value.agreed.free && !cb.value.waitingForCard)
const hasPlan = computed(() => !!cb.value?.agreed || runningPaid.value)
const per = (i: BillingInterval | null | undefined) => i === 'year' ? 'a year' : 'a month'
const planLine = computed(() => {
    const b = cb.value
    if (!b) return ''
    const a = b.agreed
    if (!a) return b.status === 'trial' ? `No plan yet. Trial ends ${date(b.trialEndsAt)}.` : b.status === 'expired' ? 'No plan. Their site is paused.' : statusName[b.status]
    const what = a.free ? 'Free' : `${formatPence(a.amount)} ${per(a.interval)}, ${a.collection === 'invoice' ? `by invoice (${a.daysUntilDue ?? 14} days to pay)` : 'by card'}`
    if (b.waitingForCard) return `${what}. Waiting for them to add their card${a.firstPaymentAt ? `; first payment ${date(a.firstPaymentAt)}` : ''}.`
    if (b.cancelAtPeriodEnd) return `${what}. Ends ${date(b.currentPeriodEnd)}.`
    return `${what}. ${statusName[b.status]}${!a.free && b.currentPeriodEnd ? `, next payment ${date(b.currentPeriodEnd)}` : ''}.`
})
const outcomeMsg = (o: string, email: string) => ({
    waiting: `Saved. ${form.email ? `${email} has an email asking them to set up their payments.` : 'They can set up their payments from Billing.'}`,
    started: `Saved. The plan has started${form.email ? ` and ${email} has an email about it` : ''}. Stripe sends each invoice.`,
    free: `Saved. The plan is free and applies now${form.email ? `; ${email} has an email about it` : ''}.`,
    changed: `Saved. The change applies ${form.when === 'now' ? 'now' : 'from their next payment'}${form.email ? `; ${email} has an email about it` : ''}.`
} as Record<string, string>)[o] ?? 'Saved.'
const planMsg = ref('')
const planErr = ref('')
const savingPlan = ref(false)
async function savePlan() {
    planErr.value = ''
    planMsg.value = ''
    savingPlan.value = true
    try {
        const r = await $fetch<{ outcome: string, billTo: string }>(`/api/admin/billing/sites/${siteId.value}/plan`, { method: 'PUT', body: { interval: form.interval, amount: pence(form.pounds), collection: form.collection, daysUntilDue: form.days, firstPaymentAt: form.firstOn || null, when: form.when, email: form.email } })
        const msg = outcomeMsg(r.outcome, r.billTo)
        await loadSite()
        planMsg.value = msg
    } catch (err) {
        planErr.value = errMsg(err, 'Couldn’t save the plan. Try again.')
    } finally {
        savingPlan.value = false
    }
}
// End the plan: confirmed first, saying when the site goes offline
const endAsk = ref<'now' | 'period' | null>(null)
const endDay = computed(() => cb.value?.agreed?.free ? date(new Date(Date.now() + FREE_PLAN_NOTICE_DAYS * 86400000).toISOString()) : date(cb.value?.currentPeriodEnd ?? null))
async function endPlan() {
    if (!endAsk.value) return
    planErr.value = ''
    try {
        await $fetch(`/api/admin/billing/sites/${siteId.value}/end`, { method: 'POST', body: { when: endAsk.value } })
        const msg = endAsk.value === 'now' ? 'The plan has ended.' : `The plan ends on ${endDay.value}.`
        await loadSite()
        planMsg.value = msg
    } catch (err) {
        planErr.value = errMsg(err, 'Couldn’t end the plan. Try again.')
    }
}
async function keepPlan() {
    planErr.value = ''
    try {
        await $fetch(`/api/admin/billing/sites/${siteId.value}/keep`, { method: 'POST' })
        await loadSite()
        planMsg.value = 'The plan carries on.'
    } catch (err) {
        planErr.value = errMsg(err, 'Couldn’t keep the plan. Try again.')
    }
}
const invStatus = ref('')
const invTable = useDataTable(() => invoices.value ?? [], {
    sorters: { number: i => i.number, site: i => i.siteName, for: i => i.description, amount: i => i.total, status: i => i.status, created: i => i.createdAt },
    search: i => `${i.number ?? ''} ${i.siteName ?? ''} ${i.description}`,
    filter: () => invStatus.value ? (i => i.status === invStatus.value) : null,
    initialSort: { key: 'created', dir: 'desc' }
})
// ── Invoice ──
const inv = reactive({ lines: [{ description: '', pounds: '' }], days: 14, note: '' })
const invTotal = computed(() => inv.lines.reduce((n, l) => n + (pence(l.pounds) || 0), 0))
const invErr = ref('')
const invMsg = ref('')
const sending = ref(false)
const confirmSend = ref(false)
async function sendInvoice() {
    invErr.value = ''
    sending.value = true
    try {
        const r = await $fetch<InvoiceRow>('/api/admin/billing/invoices', { method: 'POST', body: { siteId: siteId.value, items: inv.lines.map(l => ({ description: l.description, amount: pence(l.pounds) })), daysUntilDue: inv.days, note: inv.note } })
        invMsg.value = `Invoice ${r.number ?? ''} for ${formatPence(r.total)} sent to ${chosen.value?.billTo?.email}.`
        inv.lines = [{ description: '', pounds: '' }]
        inv.note = ''
        confirmSend.value = false
        await loadSite()
    } catch (err) {
        invErr.value = errMsg(err, 'Couldn’t create the invoice. Try again.')
        confirmSend.value = false
    } finally {
        sending.value = false
    }
}
const voiding = ref<string | null>(null)
async function voidInvoice(id: string) {
    await $fetch(`/api/admin/billing/invoices/${id}/void`, { method: 'POST' }).catch(() => {})
    voiding.value = null
    await loadSite()
}
const statusLook: Record<string, string> = { open: 'Unpaid', paid: 'Paid', void: 'Cancelled', uncollectible: 'Written off', draft: 'Draft' }

// ── What's included ──
const inc = reactive<Included>({ ...DEFAULT_INCLUDED })
const used = computed<Partial<Record<keyof Included, string>>>(() => {
    const u = detail.value?.usage
    if (!u) return {}
    return { pagesPerSite: `${u.pages} used`, formsPerSite: `${u.forms} used`, peoplePerSite: `${u.people} on the site`, storageGB: `${(u.storageBytes / 1024 ** 3).toFixed(u.storageBytes < 1024 ** 3 ? 2 : 1)} GB used`, sites: `${u.sites} in use` }
})
const incMsg = ref('')
const incErr = ref('')
const savingInc = ref(false)
const copyFrom = ref('')
async function saveIncluded(body: Record<string, unknown>) {
    incErr.value = ''
    incMsg.value = ''
    savingInc.value = true
    try {
        const r = await $fetch<{ included: Included }>(`/api/admin/clients/${siteId.value}/included`, { method: 'PUT', body })
        Object.assign(inc, r.included)
        await loadDetail()
        incMsg.value = body.copyFrom ? 'Copied. It applies now.' : 'Saved. It applies now.'
        copyFrom.value = ''
    } catch (err) {
        incErr.value = errMsg(err, 'Couldn’t save what’s included. Try again.')
    } finally {
        savingInc.value = false
    }
}

// ── Notes ──
const notes = ref('')
const notesMsg = ref('')
async function saveNotes() {
    notesMsg.value = ''
    try {
        await $fetch(`/api/admin/clients/${siteId.value}/notes`, { method: 'PUT', body: { notes: notes.value } })
        notesMsg.value = 'Saved.'
    } catch (err) {
        notesMsg.value = errMsg(err, 'Couldn’t save the notes. Try again.')
    }
}

await loadSite()
</script>

<template>
    <div class="admin">
        <AdminHeader />
        <main class="wrap">
            <NuxtLink to="/admin/clients" class="back">← All clients</NuxtLink>
            <div v-if="chosen" class="head">
                <h1>{{ chosen.site.name }}</h1>
                <p class="muted">{{ detail?.address }} · <NuxtLink :to="`/sites/${siteId}/billing`">See their Billing page</NuxtLink></p>
            </div>
            <p v-else class="note">That site isn’t here. It may have been deleted. <NuxtLink to="/admin/clients">Back to all clients</NuxtLink></p>

            <section v-if="chosen" class="panel box" aria-labelledby="site-h">
                <h2 id="site-h" class="visually-hidden">Their agreement</h2>
                <template v-if="chosen">
                    <p v-if="!chosen.billTo" class="note">Only platform admins own this site, and Slate never bills admins, so it’s free. To bill a client for it, invite them as an owner on the site’s People page. They’ll then be the one who pays.</p>
                    <div v-else class="who">
                        <span><b>{{ chosen.billTo.name }}</b> · {{ chosen.billTo.email }}</span>
                        <span class="muted">{{ planLine }}</span>
                        <span v-if="!chosen.billTo.isPayer" class="note">Slate covers this site at the moment. Setting a plan makes {{ chosen.billTo.name }} the payer.</span>
                        <div v-if="hasPlan && chosen.billTo.isPayer" class="row end-row">
                            <button v-if="cb?.cancelAtPeriodEnd" class="btn btn-ghost btn-sm" type="button" @click="keepPlan">Keep the plan</button>
                            <template v-else-if="!endAsk">
                                <button v-if="runningPaid || cb?.agreed?.free" class="btn btn-plain btn-sm" type="button" @click="endAsk = 'period'">End the plan…</button>
                                <button v-else class="btn btn-plain btn-sm" type="button" @click="endAsk = 'now'">Withdraw this plan…</button>
                            </template>
                        </div>
                        <div v-if="endAsk" class="confirm" role="alert">
                            <template v-if="runningPaid || cb?.agreed?.free">
                                <span class="row">
                                    <label class="radio"><input v-model="endAsk" type="radio" value="period"> {{ cb?.agreed?.free ? `In 14 days (${endDay})` : `At the end of the period (${endDay})` }}</label>
                                    <label class="radio"><input v-model="endAsk" type="radio" value="now"> Now</label>
                                </span>
                                <span>{{ endAsk === 'now' ? 'Their site goes offline straight away, and nothing more is charged.' : `Their site stays online until ${endDay}, then goes offline.` }}</span>
                            </template>
                            <span v-else>Withdraw the plan waiting for their card? Nothing has been charged. {{ cb?.trialEndsAt && new Date(cb.trialEndsAt) > new Date() ? `Their site stays online until ${date(cb.trialEndsAt)}, then pauses unless you set another plan.` : 'Their site stays paused until you set another plan.' }}</span>
                            <span class="row">
                                <button class="btn btn-sm del" type="button" @click="endPlan">{{ runningPaid || cb?.agreed?.free ? 'End the plan' : 'Withdraw it' }}</button>
                                <button class="btn btn-plain btn-sm" type="button" @click="endAsk = null">Back</button>
                            </span>
                        </div>
                        <ul v-if="chosen.cancellations.length" class="plain small">
                            <li v-for="c in chosen.cancellations" :key="c.id">Cancelled {{ date(c.createdAt) }}: {{ c.reasonLabel }}{{ c.undoneAt ? ', then kept it' : '' }}<span v-if="c.comment" class="quote">“{{ c.comment }}”</span><span v-if="c.keptBy" class="quote">Would have kept them: “{{ c.keptBy }}”</span></li>
                        </ul>
                    </div>

                    <div v-if="chosen.billTo" class="two">
                        <form class="sub" @submit.prevent="savePlan">
                            <h3>{{ hasPlan ? 'Change their price' : 'Their price' }}</h3>
                            <p class="muted small">What they pay and how. £0 makes it free. What it includes is set below.</p>
                            <div class="row3">
                                <div class="field"><label for="p-amt">Price (£)</label><input id="p-amt" v-model="form.pounds" class="inp" inputmode="decimal" placeholder="0 for free" required></div>
                                <div v-if="!formFree" class="field"><label for="p-int">How often</label><select id="p-int" v-model="form.interval" class="inp"><option value="month">Monthly</option><option value="year">Yearly</option></select></div>
                            </div>
                            <div v-if="!formFree" class="row3">
                                <div class="field"><label for="p-how">How they pay</label><select id="p-how" v-model="form.collection" class="inp"><option value="card">Card, taken automatically</option><option value="invoice">Invoice each period</option></select></div>
                                <div v-if="form.collection === 'invoice'" class="field"><label for="p-days">Days to pay</label><input id="p-days" v-model.number="form.days" class="inp" type="number" min="0" max="90"></div>
                                <div v-if="!runningPaid" class="field"><label for="p-first">First payment</label><input id="p-first" v-model="form.firstOn" class="inp" type="date" :min="today"></div>
                            </div>
                            <span v-if="!formFree && !runningPaid" class="help">Leave the date empty to take the first payment {{ form.collection === 'card' ? 'when they add their card' : 'today' }}.</span>
                            <fieldset v-if="runningPaid && !formFree" class="when">
                                <legend class="small">The new price applies</legend>
                                <label class="radio"><input v-model="form.when" type="radio" value="next"> From their next payment</label>
                                <label class="radio"><input v-model="form.when" type="radio" value="now"> Straight away, with the difference charged now</label>
                            </fieldset>
                            <p v-if="runningPaid && formFree" class="help">Making it free ends their paid plan now, with nothing more charged.</p>
                            <label class="radio small"><input v-model="form.email" type="checkbox"> Email {{ chosen.billTo.name.split(' ')[0] }} about this</label>
                            <p v-if="planErr" class="err" role="alert">{{ planErr }}</p>
                            <p v-if="planMsg" class="ok" role="status">{{ planMsg }}</p>
                            <button class="btn btn-dark self-start" type="submit" :disabled="savingPlan || form.pounds.trim() === ''">{{ savingPlan ? 'Saving…' : 'Save plan' }}</button>
                        </form>

                        <form class="sub" @submit.prevent="confirmSend = true">
                            <h3>New invoice</h3>
                            <p class="muted small">For one-off work. {{ chosen.billTo.name.split(' ')[0] }} gets an email with a link to pay by card. It also shows on their Billing page.</p>
                            <div v-for="(l, i) in inv.lines" :key="i" class="line">
                                <input v-model="l.description" class="inp" placeholder="e.g. New booking page" maxlength="200" :aria-label="`Line ${i + 1} description`">
                                <input v-model="l.pounds" class="inp amt" inputmode="decimal" placeholder="£" :aria-label="`Line ${i + 1} amount in pounds`">
                                <button v-if="inv.lines.length > 1" class="ib" type="button" :aria-label="`Remove line ${i + 1}`" @click="inv.lines.splice(i, 1)">✕</button>
                            </div>
                            <button v-if="inv.lines.length < 20" class="btn btn-ghost btn-sm self-start" type="button" @click="inv.lines.push({ description: '', pounds: '' })">Add a line</button>
                            <div class="row3">
                                <div class="field"><label for="inv-days">Due in (days)</label><input id="inv-days" v-model.number="inv.days" class="inp" type="number" min="0" max="90"></div>
                            </div>
                            <div class="field"><label for="inv-note">Note on the invoice (optional)</label><textarea id="inv-note" v-model="inv.note" class="inp" rows="2" maxlength="500" /></div>
                            <p v-if="invErr" class="err" role="alert">{{ invErr }}</p>
                            <p v-if="invMsg" class="ok" role="status">{{ invMsg }}</p>
                            <button v-if="!confirmSend" class="btn btn-dark self-start" type="submit" :disabled="!invTotal">Review invoice for {{ formatPence(invTotal) }}</button>
                            <div v-else class="confirm" role="alert">
                                <span>Send an invoice for <b>{{ formatPence(invTotal) }}</b> to <b>{{ chosen.billTo.email }}</b>, due in {{ inv.days }} days?</span>
                                <span class="row">
                                    <button class="btn btn-dark btn-sm" type="button" :disabled="sending" @click="sendInvoice">{{ sending ? 'Sending…' : 'Send invoice' }}</button>
                                    <button class="btn btn-plain btn-sm" type="button" @click="confirmSend = false">Back</button>
                                </span>
                            </div>
                        </form>
                    </div>
                </template>
            </section>

            <section v-if="chosen && detail" class="panel box" aria-labelledby="inc-h">
                <div class="row-between">
                    <div>
                        <h2 id="inc-h">What’s included</h2>
                        <p class="muted small">{{ detail.ownIncluded ? 'Set for this client.' : 'They’re on the defaults until you save this.' }} Changes apply straight away and don’t change the price.</p>
                    </div>
                    <span v-if="detail.client && detail.otherSites.length" class="row">
                        <select v-model="copyFrom" class="inp t-sel" aria-label="Copy from another client">
                            <option value="">Copy from another client…</option>
                            <option v-for="o in detail.otherSites" :key="o.id" :value="o.id">{{ o.name }}</option>
                        </select>
                        <button class="btn btn-ghost btn-sm" type="button" :disabled="!copyFrom || savingInc" @click="saveIncluded({ copyFrom })">Copy</button>
                    </span>
                </div>
                <p v-if="!detail.client" class="note">Slate covers this site, so it has everything. Set their price first to make the client the payer.</p>
                <form v-else class="inc" @submit.prevent="saveIncluded({ included: { ...inc } })">
                    <div class="inc-grid">
                        <template v-for="f in INCLUDED_FIELDS" :key="f.key">
                            <div v-if="f.kind === 'number'" class="field">
                                <label :for="`inc-${f.key}`">{{ f.label }}</label>
                                <input :id="`inc-${f.key}`" v-model.number="(inc as Record<string, unknown>)[f.key]" class="inp" type="number" min="1">
                                <span class="muted small">{{ used[f.key] }}</span>
                            </div>
                            <label v-else-if="f.kind === 'switch'" class="radio switch"><input v-model="(inc as Record<string, unknown>)[f.key]" type="checkbox"> {{ f.label }}</label>
                            <div v-else class="field">
                                <label :for="`inc-${f.key}`">{{ f.label }}</label>
                                <select :id="`inc-${f.key}`" v-model="inc.integrations" class="inp"><option value="all">All integrations</option><option value="basic">Analytics, search and WhatsApp</option></select>
                            </div>
                        </template>
                    </div>
                    <p v-if="incErr" class="err" role="alert">{{ incErr }}</p>
                    <p v-if="incMsg" class="ok" role="status">{{ incMsg }}</p>
                    <button class="btn btn-dark self-start" type="submit" :disabled="savingInc">{{ savingInc ? 'Saving…' : 'Save what’s included' }}</button>
                </form>
            </section>

            <section v-if="chosen && detail?.client" class="panel box" aria-labelledby="notes-h">
                <h2 id="notes-h">Notes</h2>
                <p class="muted small">Only you see these: what you agreed, and when.</p>
                <textarea v-model="notes" class="inp" rows="4" maxlength="2000" aria-labelledby="notes-h" />
                <span class="row"><button class="btn btn-ghost btn-sm" type="button" @click="saveNotes">Save notes</button><span v-if="notesMsg" class="muted small" role="status">{{ notesMsg }}</span></span>
            </section>

            <section v-if="chosen" class="panel" aria-labelledby="inv-h">
                <div class="ph">
                    <h2 id="inv-h">Invoices sent</h2>
                    <div v-if="(invoices?.length ?? 0) > 5" class="t-tools">
                        <select v-model="invStatus" class="t-sel" aria-label="Status">
                            <option value="">Any status</option>
                            <option v-for="(label, key) in statusLook" :key="key" :value="key">{{ label }}</option>
                        </select>
                        <input v-model="invTable.q" class="inp t-q" type="search" placeholder="Search invoices" aria-label="Search invoices">
                    </div>
                </div>
                <div class="scroll">
                    <table class="tbl">
                        <thead><tr><SortTh :table="invTable" col="number" label="Invoice" /><SortTh :table="invTable" col="for" label="For" /><SortTh :table="invTable" col="amount" label="Amount" /><SortTh :table="invTable" col="status" label="Status" /><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
                        <tbody>
                            <tr v-for="i in invTable.rows" :key="i.id">
                                <td><span class="stack"><b>{{ i.number ?? '—' }}</b><span class="muted small">{{ date(i.createdAt) }}</span></span></td>
                                <td class="desc">{{ i.description }}</td>
                                <td>{{ formatPence(i.total) }}</td>
                                <td><span class="pill" :class="i.status">{{ statusLook[i.status] ?? i.status }}</span><span v-if="i.status === 'open' && i.dueAt" class="muted small"> due {{ date(i.dueAt) }}</span></td>
                                <td class="actions">
                                    <a v-if="i.hostedUrl" :href="i.hostedUrl" target="_blank" rel="noopener" class="btn btn-ghost btn-sm">View</a>
                                    <template v-if="i.status === 'open'">
                                        <button v-if="voiding !== i.id" class="btn btn-plain btn-sm" type="button" @click="voiding = i.id">Cancel…</button>
                                        <button v-else class="btn btn-sm del" type="button" @click="voidInvoice(i.id)">Cancel invoice</button>
                                    </template>
                                </td>
                            </tr>
                            <tr v-if="!invTable.total"><td colspan="5" class="muted">{{ invoices?.length ? 'No invoices match.' : 'No invoices yet.' }}</td></tr>
                        </tbody>
                    </table>
                </div>
                <TablePager :table="invTable" noun="invoices" />
            </section>

        </main>
    </div>
</template>

<style scoped>
.admin { background: var(--paper); min-height: 100vh; }
.wrap { display: flex; flex-direction: column; gap: 20px; margin: 0 auto; max-width: 1200px; padding: 28px 40px 56px; }
/* Lines up with the logo in the top bar (.mk-wrap) */
@media (max-width: 600px) { .wrap { padding-left: 16px; padding-right: 16px; } }
.head p { margin: 6px 0 0; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
h2 { font-size: 18px; margin: 0; }
h3 { font-size: 16px; margin: 0; }
.box { display: flex; flex-direction: column; gap: 14px; padding: 20px; }
.ph { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between; padding: 16px 20px; }
.inp { font-size: 15px; height: 42px; }
textarea.inp { height: auto; padding: 10px 12px; }
.small { font-size: 13px; }
.who { background: var(--paper); border-radius: var(--radius); display: flex; flex-direction: column; gap: 4px; padding: 12px 14px; }
.note { background: #fff6e5; border-radius: var(--radius); font-size: 14px; margin-top: 6px; padding: 10px 12px; }
.two { align-items: start; display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.sub { border: 1px solid var(--line-soft); border-radius: var(--radius-lg); display: flex; flex-direction: column; gap: 12px; padding: 16px; }
.sub p { margin: 0; }
.row3 { display: grid; gap: 10px; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.row { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.nowrap { flex-wrap: nowrap; }
.line { align-items: center; display: flex; gap: 8px; }
.line .inp:first-child { flex: 1; }
.amt { width: 100px; }
.short { width: 110px; }
.ib { background: none; border: 0; border-radius: var(--radius); cursor: pointer; height: 32px; width: 32px; }
.ib:hover { background: var(--mist); }
.self-start { align-self: flex-start; }
.err { color: var(--danger); font-size: 14px; margin: 0; }
.ok { color: var(--ok-text); font-size: 14px; margin: 0; }
.confirm { background: var(--paper); border-radius: var(--radius); display: flex; flex-direction: column; gap: 10px; padding: 12px; }
.scroll { overflow-x: auto; }
.stack { display: flex; flex-direction: column; }
.desc { max-width: 320px; }
.pill { border-radius: 999px; font-size: 12px; font-weight: 700; padding: 3px 9px; background: var(--mist); }
.pill.paid { background: #e8f3ec; color: var(--ok-text); }
.pill.open { background: #fff1d6; color: #7a4b00; }
.actions { text-align: right; white-space: nowrap; }
.del { background: var(--danger); color: var(--white); }
.plain { display: flex; flex-direction: column; gap: 8px; list-style: none; margin: 0; padding: 0; }
.quote { color: var(--text-muted); display: block; font-size: 14px; margin-top: 2px; }
.needs { display: flex; flex-direction: column; gap: 8px; }
.radio { align-items: center; display: flex; gap: 8px; }
.when { border: 0; display: flex; flex-direction: column; gap: 6px; margin: 0; padding: 0; }
.end-row { margin-top: 6px; }
@media (max-width: 900px) { .two { grid-template-columns: minmax(0, 1fr); } .row3 { grid-template-columns: minmax(0, 1fr); } }
.t-tools { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.t-sel { background: var(--white); border: 1.5px solid var(--line); border-radius: var(--radius); font: inherit; font-size: 14px; height: 36px; padding: 0 8px; }
.t-q { font-size: 14px; height: 36px; width: 200px; }
.back { color: var(--text-muted); font-size: 14px; font-weight: 600; text-decoration: none; }
.row-between { align-items: flex-start; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; }
.row-between p { margin: 4px 0 0; }
.inc { display: flex; flex-direction: column; gap: 14px; }
.inc-grid { align-items: end; display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); }
.field { display: flex; flex-direction: column; gap: 4px; }
.switch { height: 42px; }
</style>
