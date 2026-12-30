<script setup lang="ts">
// CMS › one customer (design: CMS · One customer): their bookings across every event, notes, and their account
definePageMeta({ layout: 'cms', middleware: 'auth' })
const route = useRoute()
const siteId = String(route.params.siteId)
const customerId = String(route.params.customerId)
const fetcher = useRequestFetch()
const siteRole = useSiteRole(siteId)
const canEdit = computed(() => ROLE_RANK[siteRole.value] >= ROLE_RANK.editor)

interface Booking { id: string, event: string, path: string, key: string, date: string, places: number, state: 'held' | 'confirmed' | 'cancelled' | 'released', upcoming: boolean, eventCancelled: boolean, hidden: boolean }
interface Customer { id: string, name: string, email: string, phone: string, notes: string, joined: string, lastSeen: string | null, signedIn: boolean, bookings: Booking[], formReplies: { count: number, formId: string | null } }
const { data, error, refresh } = await useAsyncData(`customer-${customerId}`, () => fetcher<Customer>(`/api/sites/${siteId}/customers/${customerId}`))
useHead(() => ({ title: `${data.value?.name || data.value?.email || 'Customer'} · Slate` }))

const who = computed(() => data.value?.name || data.value?.email || '')
const first = computed(() => (data.value?.name || '').trim().split(/\s+/)[0] || 'them')
const initials = computed(() => data.value ? customerInitials(data.value.name, data.value.email) : '')
const day = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : ''
const seen = computed(() => {
    if (!data.value?.lastSeen) return 'not signed in yet'
    const d = new Date(data.value.lastSeen)
    return d.toDateString() === new Date().toDateString() ? 'last signed in today' : `last signed in ${day(data.value.lastSeen)}`
})
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
function short(key: string) {
    const [y, m, d] = key.slice(0, 10).split('-').map(Number)
    return `${DAYS[new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()]} ${d} ${MONTHS[m! - 1]}`
}
function status(b: Booking) {
    if (b.eventCancelled) return { text: 'Event or date taken away', tone: 'off' }
    if (b.state === 'cancelled') return { text: `Cancelled by ${first.value === 'them' ? 'them' : first.value}`, tone: 'off' }
    if (b.state === 'released') return { text: 'Given back', tone: 'off' }
    if (!b.upcoming) return { text: 'Went', tone: 'off' }
    return b.state === 'confirmed' ? { text: 'Confirmed', tone: 'ok' } : { text: 'Held', tone: 'held' }
}

// Confirm and Give back use the reply, as in Events › People, so the same emails go
const busy = ref<string | null>(null)
const problem = ref('')
async function act(b: Booking, change: { confirmed?: boolean, released?: boolean }) {
    busy.value = b.id
    problem.value = ''
    try {
        await $fetch(`/api/sites/${siteId}/replies/${b.id}`, { method: 'PATCH', body: change })
        await refresh()
    } catch (e) {
        problem.value = (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'That didn’t save. Try again in a moment.'
    } finally {
        busy.value = null
    }
}

const notes = ref(data.value?.notes ?? '')
const notesState = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')
async function saveNotes() {
    notesState.value = 'saving'
    try {
        await $fetch(`/api/sites/${siteId}/customers/${customerId}`, { method: 'PATCH', body: { notes: notes.value } })
        notesState.value = 'saved'
    } catch {
        notesState.value = 'error'
    }
}

const accountMsg = ref('')
async function signOutEverywhere() {
    accountMsg.value = ''
    try {
        await $fetch(`/api/sites/${siteId}/customers/${customerId}/sign-out`, { method: 'POST' })
        accountMsg.value = `${first.value === 'them' ? 'They’re' : `${first.value}’s`} signed out on every device.`
        await refresh()
    } catch {
        accountMsg.value = 'That didn’t work. Try again in a moment.'
    }
}
const removing = ref(false)
async function remove() {
    try {
        await $fetch(`/api/sites/${siteId}/customers/${customerId}`, { method: 'DELETE' })
        await navigateTo(`/sites/${siteId}/customers`)
    } catch {
        accountMsg.value = 'That didn’t work. Try again in a moment.'
    }
}
</script>

<template>
    <div class="page">
        <NuxtLink :to="`/sites/${siteId}/customers`" class="back">← Customers</NuxtLink>
        <p v-if="error" class="panel box muted" role="alert">{{ error.statusCode === 404 ? 'That customer isn’t here. They may have deleted their account.' : 'Couldn’t load this customer. Refresh the page to try again.' }}</p>

        <template v-else-if="data">
            <div class="head">
                <div class="who">
                    <span class="avatar" aria-hidden="true">{{ initials }}</span>
                    <div>
                        <h1>{{ who }}</h1>
                        <p class="muted">{{ data.email }}<template v-if="data.phone"> · {{ data.phone }}</template> · joined {{ day(data.joined) }} · {{ seen }}</p>
                    </div>
                </div>
                <a class="btn btn-ghost btn-sm" :href="`mailto:${data.email}`">Email {{ first }}</a>
            </div>

            <div class="two">
                <section class="panel" aria-labelledby="b-h">
                    <div class="ph"><h2 id="b-h">Bookings</h2><span class="muted small">Across every event, newest first</span></div>
                    <p v-if="problem" class="err pad" role="alert">{{ problem }}</p>
                    <div class="scroll">
                        <table class="tbl">
                            <thead><tr><th scope="col">Date</th><th scope="col">Event</th><th scope="col">Places</th><th scope="col">Status</th><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
                            <tbody>
                                <tr v-for="b in data.bookings" :key="b.id">
                                    <td class="nowrap">{{ short(b.key) }}</td>
                                    <td>{{ b.event }}</td>
                                    <td>{{ b.places }}</td>
                                    <td><span class="pill" :class="status(b).tone">{{ status(b).text }}</span></td>
                                    <td class="acts">
                                        <template v-if="canEdit && b.upcoming && !b.eventCancelled && (b.state === 'held' || b.state === 'confirmed')">
                                            <button v-if="b.state === 'held'" class="link" type="button" :disabled="busy === b.id" @click="act(b, { confirmed: true })">Confirm</button>
                                            <button class="link" type="button" :disabled="busy === b.id" @click="act(b, { released: true })">Give back</button>
                                        </template>
                                    </td>
                                </tr>
                                <tr v-if="!data.bookings.length"><td colspan="5" class="muted">No bookings yet.</td></tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                <div class="side">
                    <section class="panel box" aria-labelledby="n-h">
                        <h2 id="n-h">Notes</h2>
                        <p class="muted small">Only you and your team see these.</p>
                        <textarea v-model="notes" class="inp area" rows="4" maxlength="5000" :disabled="!canEdit" aria-labelledby="n-h" @input="notesState = 'idle'" />
                        <span v-if="canEdit" class="row">
                            <button class="btn btn-dark btn-sm" type="button" :disabled="notesState === 'saving' || notes === data.notes && notesState !== 'error'" @click="saveNotes">{{ notesState === 'saving' ? 'Saving…' : 'Save notes' }}</button>
                            <span v-if="notesState === 'saved'" class="muted small" role="status">Saved</span>
                            <span v-if="notesState === 'error'" class="err" role="alert">Couldn’t save. Try again.</span>
                        </span>
                    </section>

                    <section class="panel box" aria-labelledby="f-h">
                        <h2 id="f-h">Form replies</h2>
                        <p class="muted small">{{ data.formReplies.count ? `${data.formReplies.count} ${data.formReplies.count === 1 ? 'form message' : 'form messages'} from this email.` : 'No other form messages from this email.' }}</p>
                        <NuxtLink v-if="data.formReplies.formId" :to="`/sites/${siteId}/forms?form=${data.formReplies.formId}`" class="btn btn-ghost btn-sm self-start">Open in Forms</NuxtLink>
                    </section>

                    <section v-if="canEdit" class="panel box" aria-labelledby="a-h">
                        <h2 id="a-h">Account</h2>
                        <p class="muted small">Signing {{ first }} out ends their sign-in on every device. Removing the account keeps their bookings and form replies.</p>
                        <span class="row">
                            <button class="btn btn-ghost btn-sm" type="button" :disabled="!data.signedIn" @click="signOutEverywhere">Sign out everywhere</button>
                            <button v-if="!removing" class="btn btn-ghost btn-sm danger" type="button" @click="removing = true">Remove account</button>
                        </span>
                        <span v-if="removing" class="confirm" role="group" aria-label="Remove this account">
                            <span>Remove {{ who }}’s account? They can make a new one by signing in again.</span>
                            <span class="row"><button class="btn btn-dark btn-sm danger-fill" type="button" @click="remove">Yes, remove it</button><button class="btn btn-ghost btn-sm" type="button" @click="removing = false">Keep it</button></span>
                        </span>
                        <p v-if="accountMsg" class="muted small" role="status">{{ accountMsg }}</p>
                    </section>
                </div>
            </div>
        </template>
    </div>
</template>

<style scoped>
.page { display: flex; flex-direction: column; gap: 20px; }
.back { font-size: 14px; font-weight: 600; text-decoration: none; }
.head { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; }
.who { align-items: center; display: flex; gap: 16px; }
.who p { margin: 4px 0 0; }
.avatar { align-items: center; background: var(--quarry); border-radius: 50%; color: var(--white); display: inline-flex; flex: none; font-weight: 800; height: 52px; justify-content: center; width: 52px; }
h2 { font-size: 17px; margin: 0; }
.small { font-size: 13px; }
.box { display: flex; flex-direction: column; gap: 10px; padding: 20px; }
.box p { margin: 0; }
.two { align-items: start; display: grid; gap: 20px; grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr); }
@media (max-width: 1000px) { .two { grid-template-columns: 1fr; } }
.side { display: flex; flex-direction: column; gap: 20px; }
.ph { align-items: baseline; display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between; padding: 16px 20px; }
.pad { padding: 0 20px; }
.scroll { overflow-x: auto; }
.tbl { min-width: 520px; }
.nowrap { white-space: nowrap; }
.pill { border-radius: 999px; font-size: 12px; font-weight: 700; padding: 3px 9px; white-space: nowrap; }
.pill.ok { background: #ddefe5; color: #1f5a3f; }
.pill.held { background: #fcebcb; color: #7a4b05; }
.pill.off { background: #e6e9ee; color: #464d5f; }
.acts { text-align: right; white-space: nowrap; }
.link { background: none; border: 0; color: var(--quarry); cursor: pointer; font: inherit; font-size: 14px; font-weight: 600; margin-left: 12px; padding: 0; text-decoration: underline; }
.area { height: auto; min-height: 96px; padding: 10px 12px; resize: vertical; }
.row { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; }
.self-start { align-self: flex-start; }
.err { color: var(--danger); font-size: 14px; }
.danger { color: var(--danger); }
.danger-fill { background: var(--danger); border-color: var(--danger); }
.confirm { background: #fbeceb; border-radius: var(--radius); display: flex; flex-direction: column; gap: 10px; padding: 12px 14px; }
</style>
