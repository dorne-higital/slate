<script setup lang="ts">
// Customer accounts: "Your account" on a client's site (designs: Site · Sign in, Site · Your account). Signed out, it's
// the sign-in box. Nothing personal is in the page itself: the bookings load in the browser, so it's never cached
// with someone's details in. Sites without customer accounts get their normal "Page not found" here.
definePageMeta({ layout: false })
const fetcher = useRequestFetch()
const route = useRoute()
if (import.meta.server) useRequestEvent()!.node.res.setHeader('cache-control', 'private, no-store')

const { data } = await useAsyncData('account-shell', () => fetcher('/api/public/page', { query: { path: '/account' } }))
if (!data.value) throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
const on = computed(() => !!data.value?.site.customers)
if (import.meta.server && !on.value) setResponseStatus(useRequestEvent()!, 404)
useSiteSeo(() => data.value
    ? { title: `${on.value ? 'Your account' : data.value.page.title} | ${data.value.site.name}`, shortTitle: 'Your account', description: '', image: '', url: `https://${data.value.site.address}/account`, siteName: data.value.site.name, noIndex: true }
    : null)
provide('siteForms', computed(() => data.value?.forms ?? {}))

interface Booking { id: string, event: string, path: string, summary: string, key: string, date: string, places: number, state: 'held' | 'confirmed' | 'cancelled' | 'released', upcoming: boolean, canCancel: boolean, canRemove: boolean, eventCancelled: boolean }
interface Me { customer: { name: string, email: string, phone: string, initials: string }, bookings: Booking[], cancel: { allowed: boolean, hours: number }, contact: { phone: string, email: string } }

const me = ref<Me | null>(null)
const loading = ref(true)
onMounted(async () => {
    if (!on.value) return
    me.value = await $fetch<Me>('/api/public/account/me').catch(() => null)
    if (me.value) {
        details.name = me.value.customer.name
        details.phone = me.value.customer.phone
    }
    loading.value = false
})

// Signed out: ask for a link
const email = ref('')
const sentTo = ref('')
const busy = ref(false)
// Back from a sign-in link that had run out
const problem = ref(route.query.link === 'expired' ? 'That link has expired. Enter your email and we’ll send a new one.' : '')
async function askForLink() {
    busy.value = true
    problem.value = ''
    try {
        const r = await $fetch<{ email: string }>('/api/public/account/sign-in-link', { method: 'POST', body: { email: email.value } })
        sentTo.value = r.email
    } catch (e) {
        problem.value = (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'That didn’t send. Check your connection and try again.'
    } finally {
        busy.value = false
    }
}

// Signed in
const siteName = computed(() => data.value?.site.name ?? '')
const first = computed(() => me.value?.customer.name.trim().split(/\s+/)[0] || 'there')
const tab = ref<'upcoming' | 'past'>('upcoming')
const upcoming = computed(() => (me.value?.bookings ?? []).filter(b => b.upcoming))
const past = computed(() => (me.value?.bookings ?? []).filter(b => !b.upcoming).reverse())
const shown = computed(() => tab.value === 'upcoming' ? upcoming.value : past.value)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const tile = (key: string) => ({ mon: MONTHS[Number(key.slice(5, 7)) - 1] ?? '', day: String(Number(key.slice(8, 10))) })
const placesText = (n: number) => (n === 1 ? '1 place' : `${n} places`)
function status(b: Booking) {
    if (b.eventCancelled) return { text: `Cancelled by ${siteName.value}`, tone: 'off' }
    if (b.state === 'cancelled') return { text: 'Cancelled', tone: 'off' }
    if (b.state === 'released') return { text: 'Place given back', tone: 'off' }
    if (!b.upcoming) return { text: 'Went', tone: 'off' }
    return b.state === 'confirmed' ? { text: 'Confirmed', tone: 'ok' } : { text: 'Waiting to be confirmed', tone: 'held' }
}
function note(b: Booking) {
    if (b.eventCancelled) return `${siteName.value} has cancelled this${b.date ? ' date' : ''}. Get in touch with them if you have any questions.`
    if (b.upcoming && b.state === 'held') return `${siteName.value} is holding your place and will confirm it soon.`
    return b.state === 'confirmed' || b.state === 'held' ? b.summary : ''
}
const active = (b: Booking) => b.upcoming && (b.state === 'held' || b.state === 'confirmed')

const asking = ref<string | null>(null)
const cancelProblem = ref('')
// Clearing a cancelled or finished booking away (the site still has it)
const removeProblem = ref('')
async function removeBooking(b: Booking) {
    removeProblem.value = ''
    try {
        await $fetch(`/api/public/account/bookings/${b.id}/remove`, { method: 'POST' })
        if (me.value) me.value.bookings = me.value.bookings.filter(x => x.id !== b.id)
    } catch (e) {
        removeProblem.value = (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'That didn’t go through. Try again in a moment.'
    }
}
async function cancel(b: Booking) {
    cancelProblem.value = ''
    try {
        await $fetch(`/api/public/account/bookings/${b.id}/cancel`, { method: 'POST' })
        b.state = 'cancelled'
        b.canCancel = false
        b.canRemove = true
        asking.value = null
    } catch (e) {
        cancelProblem.value = (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'That didn’t go through. Try again in a moment.'
    }
}

const details = reactive({ name: '', phone: '' })
const saved = ref(false)
const detailsProblem = ref('')
async function saveDetails() {
    saved.value = false
    detailsProblem.value = ''
    try {
        const c = await $fetch<Me['customer']>('/api/public/account/details', { method: 'PUT', body: details })
        if (me.value) me.value.customer = c
        saved.value = true
    } catch (e) {
        detailsProblem.value = (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'That didn’t save. Try again in a moment.'
    }
}

async function signOut() {
    await $fetch('/api/public/account/sign-out', { method: 'POST' }).catch(() => null)
    window.location.href = '/'
}
const deleting = ref(false)
async function deleteAccount() {
    await $fetch('/api/public/account/delete', { method: 'POST' }).catch(() => null)
    window.location.href = '/'
}
</script>

<template>
    <SiteShell v-if="data" :site="data.site" :menus="data.menus">
        <BlockRenderer v-if="!on" :blocks="data.page.blocks" />
        <section v-else class="acct">
            <div class="acct-in">
                <p v-if="loading" class="acct-muted">Loading your account…</p>

                <!-- Signed out -->
                <div v-else-if="!me" class="acct-card acct-signin">
                    <p class="acct-eyebrow">Your account</p>
                    <template v-if="!sentTo">
                        <h1>Sign in to see your bookings</h1>
                        <p class="acct-muted">Enter the email you booked with. We’ll send you a link to sign in, so there’s no password to remember.</p>
                        <form class="acct-form" @submit.prevent="askForLink">
                            <label for="acct-email">Email</label>
                            <input id="acct-email" v-model="email" type="email" autocomplete="email" required>
                            <p v-if="problem" class="acct-error" role="alert">{{ problem }}</p>
                            <button class="blk-btn" type="submit" :disabled="busy">{{ busy ? 'Sending…' : 'Email me a sign-in link' }}</button>
                        </form>
                        <p class="acct-small">New here? The same link makes your account. Any bookings you’ve made with this email will be waiting.</p>
                    </template>
                    <template v-else>
                        <h1>Check your email</h1>
                        <p class="acct-muted" role="status">We’ve sent a link to {{ sentTo }}. It works for 30 minutes.</p>
                        <button class="acct-link" type="button" :disabled="busy" @click="askForLink">Send it again</button>
                    </template>
                </div>

                <!-- Signed in -->
                <template v-else>
                    <header class="acct-head">
                        <span class="acct-me" aria-hidden="true">{{ me.customer.initials }}</span>
                        <div>
                            <h1>Hello, {{ first }}</h1>
                            <p class="acct-muted">Your bookings with {{ siteName }}.</p>
                        </div>
                    </header>

                    <div class="acct-tabs" role="tablist">
                        <button role="tab" type="button" :aria-selected="tab === 'upcoming'" @click="tab = 'upcoming'">Upcoming ({{ upcoming.length }})</button>
                        <button role="tab" type="button" :aria-selected="tab === 'past'" @click="tab = 'past'">Past ({{ past.length }})</button>
                    </div>

                    <p v-if="!shown.length" class="acct-muted acct-empty">
                        {{ tab === 'upcoming' ? 'Nothing booked yet. When you book with this email, it shows here.' : 'Nothing here yet.' }}
                        <NuxtLink v-if="tab === 'upcoming'" to="/events">See what’s on</NuxtLink>
                    </p>
                    <ul v-else class="acct-list">
                        <li v-for="b in shown" :key="b.id" class="acct-card acct-booking">
                            <div class="acct-tile" aria-hidden="true"><span>{{ tile(b.key).mon }}</span><b>{{ tile(b.key).day }}</b></div>
                            <div class="acct-body">
                                <div class="acct-title"><h2>{{ b.event }}</h2><span class="acct-pill" :class="`tone-${status(b).tone}`">{{ status(b).text }}</span></div>
                                <p class="acct-when">{{ b.date }} · {{ placesText(b.places) }}</p>
                                <p v-if="note(b)" class="acct-muted">{{ note(b) }}</p>
                                <div v-if="asking === b.id" class="acct-confirm" role="group" aria-label="Cancel this booking">
                                    <p><b>Cancel {{ b.event }} on {{ b.date }}?</b></p>
                                    <p class="acct-muted">Your {{ placesText(b.places) }} go back so someone else can book {{ b.places === 1 ? 'it' : 'them' }}. We’ll email you to say it’s done, and let {{ siteName }} know.</p>
                                    <p v-if="cancelProblem" class="acct-error" role="alert">{{ cancelProblem }}</p>
                                    <div class="acct-actions">
                                        <button class="blk-btn" type="button" @click="cancel(b)">Yes, cancel my {{ b.places === 1 ? 'place' : 'places' }}</button>
                                        <button class="blk-btn outline" type="button" @click="asking = null">Keep {{ b.places === 1 ? 'it' : 'them' }}</button>
                                    </div>
                                </div>
                                <div v-else class="acct-actions">
                                    <button v-if="b.canCancel" class="blk-btn outline acct-btn" type="button" @click="asking = b.id; cancelProblem = ''">{{ b.state === 'held' ? 'Cancel my request' : `Cancel my ${b.places === 1 ? 'place' : 'places'}` }}</button>
                                    <NuxtLink v-if="!b.eventCancelled" :to="b.path" class="acct-link">View the event</NuxtLink>
                                    <button v-if="b.canRemove" class="acct-link" type="button" @click="removeBooking(b)">Remove from my bookings</button>
                                    <span v-else-if="active(b) && !b.canCancel" class="acct-small">To change this, get in touch<template v-if="me.contact.phone || me.contact.email"> on <a v-if="me.contact.phone" :href="`tel:${me.contact.phone.replace(/\s+/g, '')}`">{{ me.contact.phone }}</a><template v-if="me.contact.phone && me.contact.email"> or </template><a v-if="me.contact.email" :href="`mailto:${me.contact.email}`">{{ me.contact.email }}</a></template>.</span>
                                </div>
                            </div>
                        </li>
                    </ul>

                    <p v-if="removeProblem" class="acct-error" role="alert">{{ removeProblem }}</p>

                    <div class="acct-card acct-details">
                        <h2>Your details</h2>
                        <p class="acct-muted">We fill these in on booking forms for you.</p>
                        <form class="acct-form acct-grid" @submit.prevent="saveDetails">
                            <div><label for="acct-name">Name</label><input id="acct-name" v-model="details.name" type="text" autocomplete="name" maxlength="120"></div>
                            <div><label for="acct-phone">Phone</label><input id="acct-phone" v-model="details.phone" type="tel" autocomplete="tel" maxlength="40"></div>
                            <div><span class="acct-label">Email</span><p class="acct-static">{{ me.customer.email }}</p></div>
                            <div class="acct-save">
                                <button class="blk-btn" type="submit">Save</button>
                                <span v-if="saved" class="acct-small" role="status">Saved</span>
                            </div>
                            <p v-if="detailsProblem" class="acct-error" role="alert">{{ detailsProblem }}</p>
                        </form>
                    </div>

                    <div class="acct-foot">
                        <button class="acct-link" type="button" @click="signOut">Sign out</button>
                        <template v-if="!deleting"><button class="acct-link acct-danger" type="button" @click="deleting = true">Delete my account</button></template>
                        <span v-else class="acct-confirm-inline" role="group" aria-label="Delete your account">
                            <span>Delete your account? Your bookings stay with {{ siteName }}.</span>
                            <button class="acct-link acct-danger" type="button" @click="deleteAccount">Yes, delete it</button>
                            <button class="acct-link" type="button" @click="deleting = false">Keep it</button>
                        </span>
                    </div>
                </template>
            </div>
        </section>
    </SiteShell>
</template>

<style scoped>
.acct { background: var(--site-bg); color: var(--site-text); padding: 56px 20px 80px; }
.acct-in { margin: 0 auto; max-width: 760px; }
.acct h1 { color: var(--site-heading); font-family: var(--site-heading-font); font-size: clamp(28px, 4vw, 38px); line-height: 1.15; margin: 0 0 8px; }
.acct h2 { color: var(--site-heading); font-family: var(--site-heading-font); font-size: 19px; line-height: 1.3; margin: 0; }
.acct-eyebrow { color: var(--site-primary-ink, var(--site-primary)); font-size: 13px; font-weight: 700; letter-spacing: .08em; margin: 0 0 10px; text-transform: uppercase; }
.acct-muted { color: var(--site-muted); margin: 0; }
.acct-small { color: var(--site-muted); font-size: 14px; }
.acct-error { color: #b42318; font-weight: 600; margin: 0; }
.acct-card { background: var(--site-surface); border-radius: min(var(--site-radius), 18px); padding: 24px; }
.acct-signin { margin: 0 auto; max-width: 480px; }
.acct-signin .acct-small { display: block; margin-top: 18px; }
.acct-form { display: grid; gap: 10px; margin-top: 20px; }
.acct-form label, .acct-label { color: var(--site-heading); font-size: 14px; font-weight: 600; }
.acct-form input { background: var(--site-bg); border: 1px solid color-mix(in srgb, var(--site-text) 25%, transparent); border-radius: var(--site-radius); color: var(--site-text); font: inherit; padding: 11px 12px; width: 100%; }
.acct-form input:focus { outline: 2px solid var(--site-primary); outline-offset: 1px; }
.acct-form .blk-btn { justify-self: start; }
.acct-link { background: none; border: 0; color: var(--site-heading); cursor: pointer; font: inherit; font-weight: 600; padding: 0; text-decoration: underline; text-underline-offset: 4px; }
.acct-danger { color: #b42318; }
.acct-head { align-items: center; display: flex; gap: 16px; margin-bottom: 28px; }
.acct-me { align-items: center; background: var(--site-primary); border-radius: 50%; color: var(--site-primary-text); display: inline-flex; flex: none; font-weight: 700; height: 52px; justify-content: center; width: 52px; }
.acct-tabs { border-bottom: 1px solid color-mix(in srgb, var(--site-text) 15%, transparent); display: flex; gap: 24px; margin-bottom: 18px; }
.acct-tabs button { background: none; border: 0; border-bottom: 3px solid transparent; color: var(--site-muted); cursor: pointer; font: inherit; font-weight: 600; margin-bottom: -1px; padding: 8px 0; }
.acct-tabs button[aria-selected='true'] { border-color: var(--site-primary); color: var(--site-heading); }
.acct-empty { margin-bottom: 28px; }
.acct-empty a { color: var(--site-heading); font-weight: 600; margin-left: 4px; }
.acct-list { display: grid; gap: 14px; list-style: none; margin: 0 0 28px; padding: 0; }
.acct-booking { display: flex; gap: 18px; }
.acct-tile { align-items: center; background: var(--site-bg); border-radius: min(var(--site-radius), 12px); display: flex; flex: none; flex-direction: column; height: 64px; justify-content: center; width: 60px; }
.acct-tile span { color: var(--site-muted); font-size: 12px; font-weight: 700; text-transform: uppercase; }
.acct-tile b { color: var(--site-heading); font-size: 22px; line-height: 1; }
.acct-body { display: grid; flex: 1; gap: 6px; min-width: 0; }
.acct-title { align-items: center; display: flex; flex-wrap: wrap; gap: 8px 12px; }
.acct-when { margin: 0; }
.acct-pill { border-radius: 999px; font-size: 12px; font-weight: 700; padding: 3px 10px; }
.tone-ok { background: #ddefe5; color: #1f5a3f; }
.tone-held { background: #fcebcb; color: #7a4b05; }
.tone-off { background: #e6e9ee; color: #464d5f; }
.acct-actions { align-items: center; display: flex; flex-wrap: wrap; gap: 12px 20px; margin-top: 6px; }
.acct-btn { font-size: 15px; min-height: 0; padding: 9px 16px; }
.acct-confirm { background: var(--site-bg); border-radius: min(var(--site-radius), 12px); display: grid; gap: 6px; margin-top: 8px; padding: 16px; }
.acct-confirm p { margin: 0; }
.acct-details { margin-bottom: 24px; }
.acct-grid { grid-template-columns: 1fr 1fr; gap: 14px 18px; }
.acct-grid > div { display: grid; gap: 6px; }
.acct-static { margin: 0; padding: 11px 0; }
.acct-save { align-content: end; align-items: center; display: flex !important; gap: 12px; }
.acct-foot { display: flex; flex-wrap: wrap; gap: 12px 24px; }
.acct-confirm-inline { align-items: center; display: flex; flex-wrap: wrap; gap: 8px 16px; }
@media (max-width: 560px) {
    .acct { padding: 32px 16px 56px; }
    .acct-booking { flex-direction: column; gap: 12px; }
    .acct-tile { align-self: flex-start; flex-direction: row; gap: 6px; height: auto; justify-content: flex-start; padding: 6px 10px; width: auto; }
    .acct-tile b { font-size: 16px; }
    .acct-grid { grid-template-columns: 1fr; }
}
</style>
