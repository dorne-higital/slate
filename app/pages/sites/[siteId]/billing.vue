<script setup lang="ts">
definePageMeta({ layout: 'cms', middleware: 'auth' })
const route = useRoute()
const siteId = String(route.params.siteId)

interface BillingPage {
    billing: BillingSummary
    sitesUsed: number
    pages?: { used: number, packs: number, limit: number }
    card: { brand: string, last4: string, expMonth: number, expYear: number } | null
    details: { name: string, address: string, taxId: string } | null
    nextPayment?: { amount: number | null, date: string | null } | null
    invoices: { id: string, date: string, description: string, amount: number, status: string, pdf: string | null, url: string | null }[]
}

const { data: fetched, refresh } = await useAsyncData(`billing-${siteId}`, () => useRequestFetch()<BillingPage>(`/api/sites/${siteId}/billing`))
const { me } = useMe()

// Platform admins never pay, so they can preview what a client sees with sample data
type Preview = 'off' | 'waiting' | 'paying' | 'expired'
const preview = ref<Preview>('off')
const day = 86400000
const sample = computed<BillingPage | null>(() => {
    if (preview.value === 'off') return null
    const business = findPlan('business')!
    const paying = preview.value === 'paying'
    const agreed: AgreedPlan = { plan: 'business', interval: 'month', amount: 2500, collection: 'card', daysUntilDue: null, firstPaymentAt: null, free: false }
    const billing: BillingSummary = {
        status: paying ? 'active' : preview.value === 'waiting' ? 'trial' : 'expired',
        plan: paying ? 'business' : null,
        interval: paying ? 'month' : null,
        trialEndsAt: new Date(Date.now() + (preview.value === 'waiting' ? 6 : -2) * day).toISOString(),
        currentPeriodEnd: paying ? new Date(Date.now() + 12 * day).toISOString() : null,
        cancelAtPeriodEnd: false,
        limits: business.limits,
        payerName: 'Sample client',
        youPay: true,
        specialPrice: null,
        freeDomain: false,
        agreed: preview.value === 'expired' ? null : agreed,
        waitingForCard: preview.value === 'waiting'
    }
    return {
        billing,
        sitesUsed: 1,
        pages: { used: 14, packs: 0, limit: business.limits.pagesPerSite },
        card: paying ? { brand: 'visa', last4: '4417', expMonth: 8, expYear: 2028 } : null,
        details: paying ? { name: 'Bramble & Oak Upholstery Ltd', address: 'Unit 4, Mead Street, Bristol, BS3 4RP', taxId: '' } : null,
        nextPayment: paying ? { amount: 2500, date: new Date(Date.now() + 12 * day).toISOString() } : null,
        invoices: paying ? [0, 1, 2].map(i => ({ id: `in_${i}`, date: new Date(Date.now() - (18 + i * 30) * day).toISOString(), description: 'Business plan, monthly', amount: 2500, status: 'paid', pdf: null, url: null })) : []
    }
})
const data = computed(() => sample.value ?? fetched.value)
const invTable = useDataTable(() => data.value?.invoices ?? [], {
    sorters: { date: i => i.date, description: i => i.description, amount: i => i.amount, status: i => i.status },
    initialSort: { key: 'date', dir: 'desc' },
    pageSize: 10
})
useHead({ title: 'Billing · Slate' })

// Back from Stripe Checkout: pull the new subscription straight away
const justPaid = ref(route.query.done === '1')
onMounted(async () => {
    if (!justPaid.value) return
    await $fetch(`/api/sites/${siteId}/billing/sync`, { method: 'POST' }).catch(() => {})
    await refresh()
    await useMe().refresh()
    navigateTo({ query: {} }, { replace: true })
})

const b = computed(() => data.value?.billing)
const agreed = computed(() => b.value?.agreed ?? null)
const busy = ref<string | null>(null)
const error = ref('')
const current = computed(() => findPlan(b.value?.plan ?? agreed.value?.plan))
const date = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : ''
const per = (interval: BillingInterval | null | undefined) => interval === 'year' ? 'a year' : 'a month'
// A plan is running: paid by card or invoice, or free
const running = computed(() => (b.value?.status === 'active' || b.value?.status === 'past_due') && !!current.value)
const free = computed(() => !!agreed.value?.free)
const priceText = computed(() => free.value ? 'Free' : agreed.value ? `${formatPence(agreed.value.amount)} ${per(agreed.value.interval)}` : current.value && b.value?.interval ? `${formatPence(b.value.interval === 'year' ? current.value.yearly : current.value.monthly)} ${per(b.value.interval)}` : '')
const howText = computed(() => free.value ? 'Nothing to pay' : agreed.value?.collection === 'invoice' ? `By invoice, to pay within ${agreed.value.daysUntilDue ?? 14} days by card or bank transfer` : 'By card, taken automatically')
const byCard = computed(() => !free.value && agreed.value?.collection !== 'invoice')

const isPreview = () => {
    if (preview.value === 'off') return false
    error.value = 'This is a preview. In the real page this does it for real.'
    return true
}
async function post<T>(path: string, body?: Record<string, unknown>) {
    return await $fetch<T>(`/api/sites/${siteId}/billing/${path}`, { method: 'POST', body })
}
const fail = (err: unknown) => { error.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'That didn’t work. Please try again.' }
async function go(path: 'checkout' | 'portal') {
    if (isPreview()) return
    busy.value = path
    error.value = ''
    try {
        window.location.href = (await post<{ url: string }>(path)).url
    } catch (err) {
        fail(err)
        busy.value = null
    }
}
const setUp = () => go('checkout')
const manage = () => go('portal')

// Cancel: asks why, then ends at the end of the period they've paid for (a free plan: in 14 days)
const cancelOpen = ref(false)
const cancelForm = reactive({ reason: '', comment: '', keptBy: '' })
const endsOn = computed(() => free.value ? new Date(Date.now() + FREE_PLAN_NOTICE_DAYS * day).toISOString() : b.value?.currentPeriodEnd)
async function cancelPlan() {
    if (isPreview()) return
    if (!cancelForm.reason) {
        error.value = 'Pick a reason first.'
        return
    }
    busy.value = 'cancel'
    error.value = ''
    try {
        await post('cancel', { ...cancelForm })
        cancelOpen.value = false
        await refresh()
    } catch (err) {
        fail(err)
    } finally {
        busy.value = null
    }
}
async function keepPlan() {
    if (isPreview()) return
    busy.value = 'keep'
    error.value = ''
    try {
        await post('keep')
        await refresh()
    } catch (err) {
        fail(err)
    } finally {
        busy.value = null
    }
}

// Business: packs of extra pages, confirmed before anything is charged
const packAsk = ref<1 | -1 | null>(null)
const packPrice = computed(() => `${formatPence(pagePackPrice(b.value?.interval ?? 'month'))} a ${b.value?.interval === 'year' ? 'year' : 'month'}`)
async function changePacks() {
    if (!packAsk.value) return
    if (isPreview()) {
        packAsk.value = null
        return
    }
    busy.value = 'packs'
    error.value = ''
    try {
        await $fetch(`/api/sites/${siteId}/page-packs`, { method: 'POST', body: { change: packAsk.value } })
        packAsk.value = null
        await refresh()
    } catch (err) {
        fail(err)
    } finally {
        busy.value = null
    }
}
const hasSubscription = computed(() => running.value && !free.value)
</script>

<template>
    <div class="page">
        <div class="head">
            <h1>Billing</h1>
            <div v-if="me?.isPlatformAdmin" class="seg" role="group" aria-label="Preview the client view">
                <span class="seg-label">Preview</span>
                <button v-for="p in (['off', 'waiting', 'paying', 'expired'] as const)" :key="p" type="button" :class="{ on: preview === p }" :aria-pressed="preview === p" @click="preview = p; error = ''">{{ { off: 'This site', waiting: 'Waiting for card', paying: 'Paying', expired: 'Paused' }[p] }}</button>
            </div>
        </div>
        <p v-if="preview !== 'off'" class="note">Preview with sample data. This is what a client sees; nothing here is real.</p>
        <p v-if="justPaid" class="ok-box" role="status">Thanks. Your plan is being set up; this page updates in a moment.</p>
        <p v-if="error" class="error-box" role="alert">{{ error }}</p>

        <template v-if="b">
            <!-- No bill -->
            <section v-if="b.status === 'comped'" class="panel box">
                <h2>No plan needed</h2>
                <p class="muted">This site is looked after by Slate, so there’s nothing to pay.</p>
            </section>

            <!-- Someone else pays -->
            <section v-else-if="!b.youPay" class="panel box">
                <h2>Your plan</h2>
                <p class="muted">This site is on {{ b.payerName ?? 'the owner' }}’s {{ current?.name ? `${current.name} plan` : 'account' }}. Only they can change it.</p>
            </section>

            <!-- Slate hasn't set a plan yet -->
            <section v-else-if="!agreed && !running" class="panel box" aria-labelledby="none-h">
                <h2 id="none-h">Your plan</h2>
                <p>Slate will set up your plan with you, at a price agreed together. You’ll get an email when it’s ready.</p>
                <p v-if="b.status === 'trial'" class="note">Your site is online until {{ date(b.trialEndsAt) }} while we do.</p>
                <p v-else-if="b.status === 'expired'" class="note warn">Your site is paused, so visitors can’t see it. Nothing has been deleted. Get in touch and we’ll set up your plan.</p>
                <NuxtLink :to="`/sites/${siteId}/support`" class="btn btn-ghost btn-sm self-start">Get in touch</NuxtLink>
            </section>

            <!-- A card plan is waiting for their card -->
            <section v-else-if="b.waitingForCard && agreed" class="panel box" aria-labelledby="wait-h">
                <h2 id="wait-h" class="eyebrow">Your plan</h2>
                <b class="plan-name">{{ current?.name }}</b>
                <span class="muted">{{ priceText }}, by card, taken automatically</span>
                <p>Your plan is ready. Add your card to start it. {{ agreed.firstPaymentAt ? `Your first payment is on ${date(agreed.firstPaymentAt)}.` : 'Your first payment is taken today.' }}</p>
                <p v-if="b.status === 'trial'" class="note">Set up your payments before {{ date(b.trialEndsAt) }} to keep your site online.</p>
                <p v-else-if="b.status === 'expired'" class="note warn">Your site is paused, so visitors can’t see it. It comes back as soon as you set up your payments.</p>
                <button class="btn btn-dark self-start" type="button" :disabled="!!busy" @click="setUp">{{ busy === 'checkout' ? 'Opening Stripe…' : 'Set up your payments' }}</button>
                <ul v-if="current" class="feats">
                    <li v-for="f in planFeatures(current)" :key="f">{{ f }}</li>
                </ul>
                <p class="muted small">Payments are handled securely by Stripe.</p>
            </section>

            <template v-else>
                <div class="two">
                    <section class="panel box" aria-labelledby="plan-h">
                        <div>
                            <h2 id="plan-h" class="eyebrow">Your plan</h2>
                            <b class="plan-name">{{ current?.name ?? 'No plan' }}</b>
                        </div>
                        <div class="how">
                            <b>{{ priceText }}</b>
                            <span class="muted">{{ howText }}</span>
                        </div>

                        <p v-if="b.status === 'expired'" class="note warn">Your plan has ended and your site is paused, so visitors can’t see it. Nothing has been deleted. Get in touch to start again.</p>
                        <p v-else-if="b.status === 'past_due'" class="note warn">Your last payment didn’t go through. {{ byCard ? 'Update your card' : 'Pay the open invoice below' }} so your site stays online.</p>
                        <div v-else-if="b.cancelAtPeriodEnd" class="note warn">
                            <p class="small">Your plan ends on {{ date(b.currentPeriodEnd) }}, and your site goes offline then. Changed your mind?</p>
                            <button class="btn btn-dark btn-sm self-start" type="button" :disabled="!!busy" @click="keepPlan">{{ busy === 'keep' ? 'Saving…' : 'Keep my plan' }}</button>
                        </div>
                        <p v-else-if="data?.nextPayment?.date" class="muted">Next payment<template v-if="data.nextPayment.amount"> of {{ formatPence(data.nextPayment.amount) }}</template> on {{ date(data.nextPayment.date) }}.</p>

                        <ul v-if="current" class="feats">
                            <li v-for="f in planFeatures(current)" :key="f">{{ f }}</li>
                        </ul>
                        <div v-if="b.limits.sites > 1 || b.limits.extraSiteMonthly" class="sites-used">
                            <span class="muted small">{{ data?.sitesUsed }} of {{ b.limits.sites }} included sites used<template v-if="(data?.sitesUsed ?? 0) > b.limits.sites">, plus {{ (data?.sitesUsed ?? 0) - b.limits.sites }} extra at {{ formatPence(extraSitePrice(b.interval ?? 'month')) }} a {{ b.interval === 'year' ? 'year' : 'month' }} each</template>.</span>
                            <NuxtLink to="/sites" class="btn btn-ghost btn-sm">Add a site</NuxtLink>
                        </div>
                        <div v-if="data?.pages" class="sites-used pages-used">
                            <span class="muted small">
                                {{ data.pages.used }} of {{ data.pages.limit }} pages used on this site<template v-if="data.pages.packs">, including {{ data.pages.packs * PAGE_PACK.pages }} extra at {{ packPrice }} per {{ PAGE_PACK.pages }}</template>.
                            </span>
                            <span v-if="b.limits.pagePacks && hasSubscription && !packAsk" class="row">
                                <button v-if="data.pages.packs" class="btn btn-plain btn-sm" type="button" :disabled="!!busy" @click="packAsk = -1">Remove {{ PAGE_PACK.pages }}</button>
                                <button class="btn btn-ghost btn-sm" type="button" :disabled="!!busy" @click="packAsk = 1">Add {{ PAGE_PACK.pages }} pages</button>
                            </span>
                        </div>
                        <div v-if="packAsk" class="pack-ask">
                            <p v-if="packAsk === 1">Add {{ PAGE_PACK.pages }} more pages to this site for <b>{{ packPrice }}</b>? It’s added to your plan now, and today’s bill covers just the rest of this period.</p>
                            <p v-else>Remove {{ PAGE_PACK.pages }} extra pages from this site? You’ll pay {{ packPrice }} less, with credit for the rest of this period.</p>
                            <span class="row">
                                <button class="btn btn-dark btn-sm" type="button" :disabled="busy === 'packs'" @click="changePacks">{{ busy === 'packs' ? 'Saving…' : packAsk === 1 ? `Add for ${packPrice}` : 'Remove them' }}</button>
                                <button class="btn btn-plain btn-sm" type="button" @click="packAsk = null">Back</button>
                            </span>
                        </div>
                    </section>

                    <div class="col">
                        <section v-if="data?.card || (hasSubscription && byCard)" class="panel box" aria-labelledby="pm-h">
                            <h2 id="pm-h">Payment method</h2>
                            <div class="row-between">
                                <span v-if="data?.card" class="card"><b class="brand">{{ data.card.brand.toUpperCase() }}</b> ending {{ data.card.last4 }} <span class="muted">· expires {{ String(data.card.expMonth).padStart(2, '0') }}/{{ data.card.expYear }}</span></span>
                                <span v-else class="muted">No card saved</span>
                                <button class="btn btn-ghost btn-sm" type="button" :disabled="!!busy" @click="manage">Change</button>
                            </div>
                        </section>
                        <section v-if="data?.details && (data.details.name || data.details.address)" class="panel box" aria-labelledby="bd-h">
                            <h2 id="bd-h">Billing details</h2>
                            <div class="row-between">
                                <span class="details">
                                    <b>{{ data.details.name }}</b>
                                    <span v-if="data.details.address" class="muted">{{ data.details.address }}</span>
                                    <span v-if="data.details.taxId" class="muted">VAT number: {{ data.details.taxId }}</span>
                                </span>
                                <button class="btn btn-ghost btn-sm" type="button" :disabled="!!busy" @click="manage">Edit details</button>
                            </div>
                        </section>
                    </div>
                </div>
            </template>

            <section v-if="b.youPay && data?.invoices.length" class="panel" aria-labelledby="inv-h">
                <div class="ph"><h2 id="inv-h">Invoices</h2></div>
                <div class="scroll">
                    <table class="tbl">
                        <thead><tr><SortTh :table="invTable" col="date" label="Date" /><SortTh :table="invTable" col="description" label="Description" /><SortTh :table="invTable" col="amount" label="Amount" /><SortTh :table="invTable" col="status" label="Status" /><th scope="col"><span class="visually-hidden">Download</span></th></tr></thead>
                        <tbody>
                            <tr v-for="i in invTable.rows" :key="i.id">
                                <td>{{ new Date(i.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) }}</td>
                                <td>{{ i.description }}</td>
                                <td>{{ formatPence(i.amount) }}</td>
                                <td>{{ i.status === 'paid' ? 'Paid' : i.status === 'open' ? 'Due' : i.status === 'void' ? 'Cancelled' : i.status }}</td>
                                <td class="end">
                                    <a v-if="i.status === 'open' && i.url" :href="i.url" target="_blank" rel="noopener">Pay now</a>
                                    <a v-else-if="i.pdf" :href="i.pdf" target="_blank" rel="noopener">Download PDF</a>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    <TablePager :table="invTable" noun="invoices" />
                </div>
            </section>

            <template v-if="b.youPay && running && b.status === 'active' && !b.cancelAtPeriodEnd">
                <button v-if="!cancelOpen" class="btn btn-plain danger self-start" type="button" @click="cancelOpen = true; error = ''">Cancel my plan</button>
                <form v-else class="panel box cancel" aria-labelledby="cancel-h" @submit.prevent="cancelPlan">
                    <h2 id="cancel-h">Cancel your plan</h2>
                    <p>Your plan ends on <b>{{ date(endsOn) }}</b><template v-if="!free">, the end of the period you’ve paid for</template>. Your site stays online until then, and you can change your mind any time before.</p>
                    <fieldset>
                        <legend>Why are you cancelling?</legend>
                        <label v-for="r in CANCEL_REASONS" :key="r.key" class="radio"><input v-model="cancelForm.reason" type="radio" name="reason" :value="r.key"> {{ r.label }}</label>
                    </fieldset>
                    <div class="field">
                        <label for="c-comment">Anything else you’d like to tell us? (optional)</label>
                        <textarea id="c-comment" v-model="cancelForm.comment" class="inp" rows="3" maxlength="1000" />
                    </div>
                    <div class="field">
                        <label for="c-kept">Is there anything that would have kept you? (optional)</label>
                        <textarea id="c-kept" v-model="cancelForm.keptBy" class="inp" rows="3" maxlength="1000" />
                    </div>
                    <span class="row">
                        <button class="btn btn-danger" type="submit" :disabled="!!busy">{{ busy === 'cancel' ? 'Cancelling…' : 'Cancel my plan' }}</button>
                        <button class="btn btn-ghost" type="button" @click="cancelOpen = false">Keep my plan</button>
                    </span>
                </form>
            </template>
        </template>
    </div>
</template>

<style scoped>
.page { display: flex; flex-direction: column; gap: 24px; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
h2 { font-size: 18px; margin: 0; }
.eyebrow { color: var(--text-muted); font-size: 14px; font-weight: 700; }
.two { align-items: start; display: grid; gap: 24px; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); }
.col { display: flex; flex-direction: column; gap: 24px; }
.box { display: flex; flex-direction: column; gap: 14px; padding: 20px; }
.plan-top { align-items: flex-start; display: flex; gap: 12px; justify-content: space-between; }
.plan-top > div { display: flex; flex-direction: column; gap: 4px; }
.plan-name { font-size: 28px; font-weight: 800; letter-spacing: -.02em; }
.note { background: var(--paper); border-radius: var(--radius); font-size: 14px; line-height: 1.5; margin: 0; padding: 12px 14px; }
.note.warn { background: #fbeceb; color: var(--danger); }
.ok-box { background: #e8f3ec; border-radius: var(--radius); color: var(--ok-text); margin: 0; padding: 12px 14px; }
.feats { display: flex; flex-direction: column; gap: 6px; list-style: none; margin: 0; padding: 0; }
.feats li { font-size: 14px; padding-left: 22px; position: relative; }
.feats li::before { color: var(--ok); content: '✓'; font-weight: 800; left: 0; position: absolute; }
.row-between { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; }
.brand { background: var(--mist); border-radius: 4px; font-size: 12px; margin-right: 6px; padding: 2px 6px; }
.details { display: flex; flex-direction: column; gap: 2px; }
.small { font-size: 13px; margin: 0; }
.head { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; }
.seg-label { align-self: center; color: var(--text-muted); font-size: 13px; font-weight: 700; padding: 0 6px; }
.seg { background: var(--mist); border-radius: var(--radius-lg); display: inline-flex; gap: 2px; padding: 3px; }
.seg button { background: transparent; border: 0; border-radius: var(--radius); color: var(--text-body); cursor: pointer; font: inherit; font-size: 14px; font-weight: 600; height: 34px; padding: 0 12px; }
.seg button.on { background: var(--white); box-shadow: 0 1px 2px rgb(46 52 69 / 15%); color: var(--quarry); }
.ph { padding: 16px 20px; }
.scroll { overflow-x: auto; }
.end { text-align: right; }
.danger { color: var(--danger); }
.self-start { align-self: flex-start; }
@media (max-width: 1000px) { .two { grid-template-columns: minmax(0, 1fr); } }
.sites-used { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between; }
.self-start { align-self: flex-start; }
.pack-ask { background: var(--paper, #f7f8fa); border-radius: 8px; display: flex; flex-direction: column; gap: 10px; padding: 14px 16px; }
.pack-ask p { margin: 0; }
.row { display: flex; flex-wrap: wrap; gap: 8px; }
.how { display: flex; flex-direction: column; gap: 2px; font-size: 15px; }
.cancel { display: flex; flex-direction: column; gap: 14px; }
.cancel fieldset { border: 0; display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; }
.cancel legend { font-weight: 700; margin-bottom: 6px; }
.radio { align-items: center; display: flex; gap: 8px; font-size: 15px; }
.cancel textarea { font: inherit; font-size: 15px; padding: 10px 12px; }
.field { display: flex; flex-direction: column; gap: 6px; }
.field label { font-weight: 600; font-size: 14px; }
.btn-danger { background: var(--danger); color: var(--white); }
</style>
