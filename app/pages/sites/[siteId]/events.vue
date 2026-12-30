<script setup lang="ts">
definePageMeta({ layout: 'cms', middleware: 'auth' })
const route = useRoute()
const siteId = String(route.params.siteId)
const siteRole = useSiteRole(siteId)
const fetcher = useRequestFetch()
useHead({ title: 'Events · Slate' })

const [{ data: events, refresh }, { data: site }] = await Promise.all([
    useAsyncData(`events-${siteId}`, () => fetcher<EditorEvent[]>(`/api/sites/${siteId}/events`)),
    useAsyncData(`site-${siteId}`, () => fetcher(`/api/sites/${siteId}`))
])
const canEdit = computed(() => ROLE_RANK[siteRole.value] >= ROLE_RANK.editor)
const now = ukNow()
const today = now.slice(0, 10)
const thisYear = today.slice(0, 4)
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// ── List: coming up first (soonest first), then finished ones ──
const view = ref<'upcoming' | 'past'>('upcoming')
const upcoming = computed(() => (events.value ?? []).filter(e => e.next || !hasDates(e.event)).sort((a, b) => (a.next?.key ?? '9').localeCompare(b.next?.key ?? '9')))
const past = computed(() => (events.value ?? []).filter(e => !e.next && hasDates(e.event)))
const shown = computed(() => (view.value === 'upcoming' ? upcoming.value : past.value))
function hasDates(m: EventMeta) {
    return m.schedule === 'repeat' ? m.repeat.days.length > 0 && !!m.repeat.from : m.dates.length > 0
}
const status = (e: EditorEvent) => e.status === 'draft' ? 'Draft' : e.hasUnpublishedChanges ? 'Changes not published' : 'Published'
const line = (e: EditorEvent) => {
    if (!hasDates(e.event)) return 'No dates yet'
    if (!e.next) return 'Finished'
    const full = e.fullCount ? ` · ${e.fullCount === e.upcomingCount ? 'Full' : `${e.fullCount} full`}` : ''
    return `${e.event.schedule === 'repeat' ? 'Next ' : ''}${occurrenceLabel(e.next, thisYear)}${full}`
}

// ── New ──
const newTitle = ref('')
const newSchedule = ref<'once' | 'repeat'>('once')
const creating = ref(false)
const error = ref('')
async function create() {
    if (!newTitle.value.trim()) return
    creating.value = true
    error.value = ''
    try {
        const e = await $fetch<EditorEvent>(`/api/sites/${siteId}/events`, { method: 'POST', body: { title: newTitle.value, schedule: newSchedule.value } })
        newTitle.value = ''
        await refresh()
        view.value = 'upcoming'
        select(e.id)
    } catch (err) {
        error.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t add the event. Please try again.'
    } finally {
        creating.value = false
    }
}

// ── Details form ──
const selectedId = ref<string | null>(upcoming.value[0]?.id ?? past.value[0]?.id ?? null)
const form = ref<{ title: string, slug: string, event: EventMeta, places: string } | null>(null)
function select(id: string) {
    selectedId.value = id
    const e = events.value?.find(x => x.id === id)
    form.value = e ? { title: e.title, slug: e.slug, event: structuredClone(toRaw(e.event)), places: e.event.places ? String(e.event.places) : '' } : null
    saved.value = false
    confirmDelete.value = false
    newSkip.value = ''
}
const selected = computed(() => events.value?.find(e => e.id === selectedId.value) ?? null)
useRevealOnPhone(selectedId, '[aria-labelledby="pp-h"]', 1100)
const categories = computed(() => [...new Set((events.value ?? []).map(e => e.event.category).filter(Boolean))])
const draftMeta = computed(() => (form.value ? cleanEventMeta({ ...form.value.event, places: form.value.places }) : null))
// The next dates as they'll be once saved, with places taken so far
const preview = computed(() => {
    if (!draftMeta.value) return []
    const taken = selected.value?.taken ?? {}
    return eventOccurrences(draftMeta.value, now).slice(0, 8).map(o => ({ ...o, label: occurrenceLabel(o, thisYear), taken: taken[o.key] ?? 0 }))
})
const totalDates = computed(() => (draftMeta.value ? eventOccurrences(draftMeta.value, now).length : 0))

function toggleDay(d: number) {
    const days = form.value!.event.repeat.days
    const i = days.indexOf(d)
    if (i >= 0) days.splice(i, 1)
    else days.push(d)
    days.sort()
}
function addDate() {
    const dates = form.value!.event.dates
    const last = dates.at(-1)
    dates.push({ date: last?.date ? addDays(last.date, 7) : addDays(today, 7), start: last?.start ?? '10:00', end: last?.end ?? '12:00' })
}
function addTime() {
    const times = form.value!.event.repeat.times
    const last = times.at(-1)
    times.push({ start: last?.end || '10:00', end: '' })
}
const newSkip = ref('')
function addSkip() {
    const r = form.value!.event.repeat
    if (newSkip.value && !r.skip.includes(newSkip.value)) r.skip = [...r.skip, newSkip.value].sort()
    newSkip.value = ''
}

const saving = ref(false)
const saved = ref(false)
async function save() {
    if (!form.value || !selected.value) return
    saving.value = true
    error.value = ''
    try {
        await $fetch(`/api/sites/${siteId}/events/${selected.value.id}`, { method: 'PATCH', body: { title: form.value.title, slug: form.value.slug, event: draftMeta.value } })
        await refresh()
        select(selected.value.id)
        saved.value = true
    } catch (err) {
        error.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t save. Please try again.'
    } finally {
        saving.value = false
    }
}
const confirmDelete = ref(false)
async function remove() {
    if (!selected.value) return
    await $fetch(`/api/sites/${siteId}/events/${selected.value.id}`, { method: 'DELETE' })
    await refresh()
    const first = upcoming.value[0] ?? past.value[0]
    if (first) select(first.id)
    else { selectedId.value = null; form.value = null }
}
// ── People: everyone who's asked for a place, date by date ──
const { data: people, refresh: refreshPeople } = await useAsyncData(
    () => `event-people-${selectedId.value}`,
    () => selectedId.value ? fetcher<EventPerson[]>(`/api/sites/${siteId}/events/${selectedId.value}/people`) : Promise.resolve([]),
    { watch: [selectedId] }
)
const showPast = ref(false)
const openKey = ref('')
const peopleDates = computed(() => {
    const byKey = new Map<string, EventPerson[]>()
    for (const p of people.value ?? []) byKey.set(p.key, [...(byKey.get(p.key) ?? []), p])
    return [...byKey.entries()].map(([key, list]) => {
        const active = list.filter(p => p.status !== 'released')
        return {
            key, list, past: key < now,
            label: list[0]!.dateLabel || occurrenceLabel({ date: key.slice(0, 10), start: key.slice(11, 16) === '00:00' ? '' : key.slice(11, 16), end: '' }, thisYear),
            people: active.length,
            places: active.reduce((n, p) => n + p.places, 0),
            held: active.filter(p => p.status === 'held').length,
            emails: [...new Set(active.map(p => p.email).filter(e => /@/.test(e)))]
        }
    })
})
const comingDates = computed(() => peopleDates.value.filter(d => !d.past))
const pastDates = computed(() => peopleDates.value.filter(d => d.past).reverse())
const shownDates = computed(() => (showPast.value ? pastDates.value : comingDates.value))
watch(selectedId, () => { openKey.value = ''; showPast.value = false; copied.value = '' })
const statusLabel = { held: 'Held', confirmed: 'Confirmed', released: 'Given back' } as const
const peopleError = ref('')
async function setPlace(p: EventPerson, body: { confirmed?: boolean, released?: boolean }) {
    peopleError.value = ''
    try {
        await $fetch(`/api/sites/${siteId}/replies/${p.replyId}`, { method: 'PATCH', body })
    } catch (err) {
        peopleError.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t change the place. Please try again.'
    }
    await Promise.all([refreshPeople(), refresh()])
}
async function confirmAll(d: { list: EventPerson[] }) {
    peopleError.value = ''
    for (const p of d.list.filter(x => x.status === 'held')) await $fetch(`/api/sites/${siteId}/replies/${p.replyId}`, { method: 'PATCH', body: { confirmed: true } })
    await Promise.all([refreshPeople(), refresh()])
}
// Opens their own email app with everyone in Bcc, so replies come back to them and nobody sees the others' addresses
const mailto = (d: { emails: string[], label: string }) =>
    `mailto:?bcc=${d.emails.map(encodeURIComponent).join(',')}&subject=${encodeURIComponent(`${selected.value?.title ?? ''} · ${d.label}`)}`
const copied = ref('')
async function copyEmails(d: { key: string, emails: string[] }) {
    await navigator.clipboard.writeText(d.emails.join(', '))
    copied.value = d.key
}
const replyLink = (p: EventPerson) => `/sites/${siteId}/forms?form=${p.formId}&reply=${p.replyId}`

if (selectedId.value) select(selectedId.value)
</script>

<template>
    <div class="page">
        <div class="head">
            <div>
                <h1>Events</h1>
                <p class="muted">
                    Classes, sessions and one-off events. Each gets its own page at {{ site?.liveAddress }}{{ EVENTS_PATH }}/…, where people pick a date and register their interest.
                    Event blocks (Upcoming events, Event cards, Calendar…) show them on your other pages.
                </p>
            </div>
            <form v-if="canEdit" class="new" @submit.prevent="create">
                <label class="visually-hidden" for="ne">New event name</label>
                <input id="ne" v-model="newTitle" class="inp" type="text" placeholder="Event name" maxlength="120">
                <label class="visually-hidden" for="ns">How often it runs</label>
                <select id="ns" v-model="newSchedule" class="inp sel">
                    <option value="once">One-off</option>
                    <option value="repeat">Repeats weekly</option>
                </select>
                <button class="btn btn-dark" type="submit" :disabled="creating || !newTitle.trim()">{{ creating ? 'Adding…' : 'Add event' }}</button>
            </form>
        </div>
        <p v-if="error" class="error-box" role="alert">{{ error }}</p>

        <div class="two">
            <section class="panel" aria-label="Events">
                <div class="tabs" role="group" aria-label="Show">
                    <button type="button" :class="{ on: view === 'upcoming' }" :aria-pressed="view === 'upcoming'" @click="view = 'upcoming'">Coming up <span class="n">{{ upcoming.length }}</span></button>
                    <button type="button" :class="{ on: view === 'past' }" :aria-pressed="view === 'past'" @click="view = 'past'">Finished <span class="n">{{ past.length }}</span></button>
                </div>
                <ul class="list">
                    <li v-for="e in shown" :key="e.id" :class="{ on: e.id === selectedId }">
                        <button type="button" class="pick" @click="select(e.id)">
                            <img v-if="e.event.cover" :src="e.event.cover" alt="" class="thumb">
                            <span v-else class="thumb date" aria-hidden="true">
                                <template v-if="e.next"><b>{{ dateParts(e.next.date).day }}</b><small>{{ dateParts(e.next.date).month }}</small></template>
                            </span>
                            <span class="txt">
                                <b>{{ e.title }}</b>
                                <span class="muted small">{{ line(e) }}</span>
                                <span class="muted small">{{ [e.event.schedule === 'repeat' ? 'Repeats' : 'One-off', status(e)].join(' · ') }}</span>
                            </span>
                        </button>
                    </li>
                    <li v-if="!shown.length" class="empty muted">{{ view === 'upcoming' ? 'Nothing coming up. Type a name above and press Add event.' : 'No finished events yet.' }}</li>
                </ul>
            </section>

            <div v-if="form && selected" class="col">
            <section class="panel box" aria-labelledby="pp-h">
                <div class="row-between">
                    <h2 id="pp-h">People</h2>
                    <div v-if="pastDates.length" class="seg-sm" role="group" aria-label="Which dates">
                        <button type="button" :class="{ on: !showPast }" :aria-pressed="!showPast" @click="showPast = false; openKey = ''">Coming up</button>
                        <button type="button" :class="{ on: showPast }" :aria-pressed="showPast" @click="showPast = true; openKey = ''">Been</button>
                    </div>
                </div>
                <p v-if="!shownDates.length" class="muted small">{{ showPast ? 'Nobody on a past date.' : 'Nobody has asked for a place yet. When people send the form on the event’s page, they show here by date.' }}</p>
                <ul v-else class="dates">
                    <li v-for="d in shownDates" :key="d.key" :class="{ open: openKey === d.key }">
                        <button type="button" class="date-row" :aria-expanded="openKey === d.key" @click="openKey = openKey === d.key ? '' : d.key">
                            <b>{{ d.label }}</b>
                            <span class="muted small">
                                {{ d.people }} {{ d.people === 1 ? 'person' : 'people' }}<template v-if="selected.event.places"> · {{ d.places }} of {{ selected.event.places }} places</template><template v-if="d.held"> · {{ d.held }} to confirm</template>
                            </span>
                        </button>
                        <div v-if="openKey === d.key" class="date-body">
                            <div class="row">
                                <a v-if="d.emails.length" class="btn btn-dark btn-sm" :href="mailto(d)">Email everyone</a>
                                <button v-if="d.emails.length" class="btn btn-ghost btn-sm" type="button" @click="copyEmails(d)">{{ copied === d.key ? 'Copied' : 'Copy emails' }}</button>
                                <button v-if="canEdit && d.held && !d.past" class="btn btn-ghost btn-sm" type="button" @click="confirmAll(d)">Confirm all</button>
                            </div>
                            <p v-if="d.emails.length" class="muted small">Email everyone opens your email app with them all in Bcc, so nobody sees the others’ addresses. Confirming or giving back a place sends them the matching email, if it’s on in <NuxtLink :to="`/sites/${siteId}/emails`">Emails</NuxtLink>.</p>
                            <ul class="people">
                                <li v-for="p in d.list" :key="p.replyId" :class="{ gone: p.status === 'released' }">
                                    <span class="who">
                                        <NuxtLink :to="p.customerId ? `/sites/${siteId}/customers/${p.customerId}` : replyLink(p)" class="name">{{ p.name || p.email || 'No name given' }}</NuxtLink>
                                        <span class="muted small">
                                            <a v-if="p.email" :href="`mailto:${p.email}`">{{ p.email }}</a><template v-if="p.email && p.phone"> · </template><a v-if="p.phone" :href="`tel:${p.phone.replace(/\s/g, '')}`">{{ p.phone }}</a>
                                        </span>
                                    </span>
                                    <span class="muted small">{{ p.places === 1 ? '1 place' : `${p.places} places` }}</span>
                                    <span class="pill" :class="p.status">{{ p.cancelled ? 'Cancelled' : statusLabel[p.status] }}</span>
                                    <span v-if="canEdit" class="acts">
                                        <button v-if="p.status !== 'confirmed'" class="btn btn-ghost btn-sm" type="button" @click="setPlace(p, { confirmed: true })">Confirm</button>
                                        <button v-if="p.status !== 'released'" class="btn btn-plain btn-sm" type="button" @click="setPlace(p, { released: true })">Give back</button>
                                    </span>
                                </li>
                            </ul>
                        </div>
                    </li>
                </ul>
                <p v-if="peopleError" class="err small" role="alert">{{ peopleError }}</p>
            </section>

            <section class="panel box" aria-labelledby="ed-h">
                <div class="row-between">
                    <h2 id="ed-h">Event details</h2>
                    <NuxtLink class="btn btn-dark btn-sm" :to="`/sites/${siteId}/pages/${selected.id}`">Edit the page</NuxtLink>
                </div>
                <p class="muted small">These show at the top of the event’s page and in event blocks. Write the rest in the page editor, then publish it there. Changes here show straight away.</p>
                <form class="fields" @submit.prevent="save">
                    <div class="field"><label for="e-title">Name</label><input id="e-title" v-model="form.title" class="inp" maxlength="120" :disabled="!canEdit"></div>
                    <div class="field">
                        <label for="e-slug">Address</label>
                        <span class="addr"><span class="muted">{{ EVENTS_PATH }}/</span><input id="e-slug" v-model="form.slug" class="inp" maxlength="80" :disabled="!canEdit"></span>
                    </div>

                    <fieldset class="group">
                        <legend>When</legend>
                        <div class="seg" role="radiogroup" aria-label="How often it runs">
                            <label :class="{ on: form.event.schedule === 'once' }"><input v-model="form.event.schedule" type="radio" value="once" :disabled="!canEdit"> One-off</label>
                            <label :class="{ on: form.event.schedule === 'repeat' }"><input v-model="form.event.schedule" type="radio" value="repeat" :disabled="!canEdit"> Repeats weekly</label>
                        </div>

                        <template v-if="form.event.schedule === 'once'">
                            <span class="help">One date, or several (like a course or a run of shows). Leave the end time empty if it’s open-ended.</span>
                            <div v-for="(d, i) in form.event.dates" :key="i" class="when-row">
                                <input v-model="d.date" class="inp" type="date" :aria-label="`Date ${i + 1}`" :disabled="!canEdit">
                                <input v-model="d.start" class="inp" type="time" :aria-label="`Date ${i + 1} starts`" :disabled="!canEdit">
                                <span class="muted" aria-hidden="true">to</span>
                                <input v-model="d.end" class="inp" type="time" :aria-label="`Date ${i + 1} ends`" :disabled="!canEdit">
                                <button v-if="canEdit" class="ib" type="button" :aria-label="`Remove date ${i + 1}`" @click="form.event.dates.splice(i, 1)">✕</button>
                            </div>
                            <button v-if="canEdit && form.event.dates.length < 60" class="btn btn-ghost btn-sm self-start" type="button" @click="addDate">Add a date</button>
                        </template>

                        <template v-else>
                            <span class="lb">On</span>
                            <div class="days" role="group" aria-label="Days it runs">
                                <button v-for="(d, i) in DAYS" :key="d" type="button" :class="{ on: form.event.repeat.days.includes(i) }" :aria-pressed="form.event.repeat.days.includes(i)" :disabled="!canEdit" @click="toggleDay(i)">{{ d }}</button>
                            </div>
                            <span class="lb">At</span>
                            <div v-for="(t, i) in form.event.repeat.times" :key="i" class="when-row times">
                                <input v-model="t.start" class="inp" type="time" :aria-label="`Session ${i + 1} starts`" :disabled="!canEdit">
                                <span class="muted" aria-hidden="true">to</span>
                                <input v-model="t.end" class="inp" type="time" :aria-label="`Session ${i + 1} ends`" :disabled="!canEdit">
                                <button v-if="canEdit && form.event.repeat.times.length > 1" class="ib" type="button" :aria-label="`Remove session ${i + 1}`" @click="form.event.repeat.times.splice(i, 1)">✕</button>
                            </div>
                            <button v-if="canEdit && form.event.repeat.times.length < 12" class="btn btn-ghost btn-sm self-start" type="button" @click="addTime">Add another time</button>
                            <span class="help">Each time is its own session, with its own places.</span>
                            <div class="pair">
                                <div class="field"><label for="e-from">Starts</label><input id="e-from" v-model="form.event.repeat.from" class="inp" type="date" :disabled="!canEdit"></div>
                                <div class="field"><label for="e-until">Ends <span class="muted">(optional)</span></label><input id="e-until" v-model="form.event.repeat.until" class="inp" type="date" :min="form.event.repeat.from" :disabled="!canEdit"><span class="help">Leave empty to keep going.</span></div>
                            </div>
                            <div class="field">
                                <label for="e-skip">Days off</label>
                                <span class="help">Bank holidays, half term, or any day it doesn’t run.</span>
                                <div v-if="form.event.repeat.skip.length" class="skips">
                                    <span v-for="d in form.event.repeat.skip" :key="d" class="skip">{{ formatDate(d, thisYear) }}<button v-if="canEdit" type="button" :aria-label="`Remove day off ${formatDate(d, thisYear)}`" @click="form.event.repeat.skip = form.event.repeat.skip.filter(x => x !== d)">✕</button></span>
                                </div>
                                <span v-if="canEdit" class="row"><input id="e-skip" v-model="newSkip" class="inp short" type="date" :min="today"><button class="btn btn-ghost btn-sm" type="button" :disabled="!newSkip" @click="addSkip">Add day off</button></span>
                            </div>
                        </template>

                        <div class="next-dates">
                            <span class="lb">Coming up</span>
                            <p v-if="!preview.length" class="muted small">{{ form.event.schedule === 'repeat' && !form.event.repeat.days.length ? 'Choose the days it runs.' : 'No dates still to come.' }}</p>
                            <ul v-else>
                                <li v-for="o in preview" :key="o.key">
                                    <span>{{ o.label }}</span>
                                    <span v-if="draftMeta?.places" class="muted small">{{ o.taken }} of {{ draftMeta.places }} taken{{ o.taken >= draftMeta.places ? ' · Full' : '' }}</span>
                                    <span v-else-if="o.taken" class="muted small">{{ o.taken }} {{ o.taken === 1 ? 'enquiry' : 'enquiries' }}</span>
                                </li>
                            </ul>
                            <p v-if="totalDates > preview.length" class="muted small">and {{ totalDates - preview.length }} more</p>
                        </div>
                    </fieldset>

                    <fieldset class="group">
                        <legend>Places</legend>
                        <div class="field">
                            <label for="e-places">Places on each date</label>
                            <input id="e-places" v-model="form.places" class="inp short" type="number" min="1" max="10000" inputmode="numeric" placeholder="No limit" :disabled="!canEdit">
                            <span class="help">Each enquiry takes the places it asks for, and a date shows “Full” when they’re gone. Confirm places or give them back under People. Leave empty for no limit.</span>
                        </div>
                    </fieldset>

                    <fieldset class="group">
                        <legend>About it</legend>
                        <div class="pair">
                            <div class="field">
                                <label for="e-cat">Category</label>
                                <input id="e-cat" v-model="form.event.category" class="inp" maxlength="40" list="e-cats" placeholder="e.g. Classes" :disabled="!canEdit">
                                <datalist id="e-cats"><option v-for="c in categories" :key="c" :value="c" /></datalist>
                                <span class="help">For filters, and for blocks that show one category.</span>
                            </div>
                            <div class="field"><label for="e-who">Who it’s for <span class="muted">(optional)</span></label><input id="e-who" v-model="form.event.who" class="inp" maxlength="80" placeholder="e.g. Under 5s" :disabled="!canEdit"></div>
                        </div>
                        <div class="pair">
                            <div class="field"><label for="e-place">Where</label><input id="e-place" v-model="form.event.place" class="inp" maxlength="120" placeholder="e.g. Main hall" :disabled="!canEdit"></div>
                            <div class="field"><label for="e-price">Price</label><input id="e-price" v-model="form.event.price" class="inp" maxlength="60" placeholder="e.g. £6, or Free" :disabled="!canEdit"></div>
                        </div>
                        <div class="field"><label for="e-sum">Short description</label><textarea id="e-sum" v-model="form.event.summary" class="inp" rows="3" maxlength="400" :disabled="!canEdit" /></div>
                        <div class="field">
                            <span class="lb">Picture</span>
                            <span class="img-row">
                                <img v-if="form.event.cover" :src="form.event.cover" alt="" class="cover">
                                <MediaPicker v-if="canEdit" :site-id="siteId" @pick="(m: MediaItem) => { form!.event.cover = m.url; if (!form!.event.coverAlt) form!.event.coverAlt = m.alt ?? '' }" />
                                <button v-if="form.event.cover && canEdit" class="btn btn-plain btn-sm" type="button" @click="form.event.cover = ''">Remove</button>
                            </span>
                        </div>
                        <div v-if="form.event.cover" class="field"><label for="e-alt">Describe the picture</label><input id="e-alt" v-model="form.event.coverAlt" class="inp" maxlength="200" :disabled="!canEdit"><span class="help">For people using screen readers.</span></div>
                        <label class="check"><input v-model="form.event.featured" type="checkbox" :disabled="!canEdit"> Featured (for Featured event blocks set to show featured ones)</label>
                    </fieldset>

                    <div v-if="canEdit" class="row-between">
                        <span class="row">
                            <button class="btn btn-dark" type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Save details' }}</button>
                            <span v-if="saved" class="muted small" role="status">Saved.{{ selected.status === 'draft' ? ' Publish the page in the page editor when it’s ready.' : '' }}</span>
                        </span>
                        <span v-if="!confirmDelete"><button class="btn btn-plain btn-sm del-link" type="button" @click="confirmDelete = true">Delete event…</button></span>
                    </div>
                    <div v-if="confirmDelete" class="confirm" role="alert">
                        <span>Delete <b>{{ selected.title }}</b> and its page? Its enquiries stay in Forms. This can’t be undone.</span>
                        <span class="row">
                            <button class="btn del" type="button" @click="remove">Delete event</button>
                            <button class="btn btn-plain btn-sm" type="button" @click="confirmDelete = false">Keep it</button>
                        </span>
                    </div>
                </form>
            </section>
            </div>
        </div>
    </div>
</template>

<style scoped>
.page { display: flex; flex-direction: column; gap: 24px; }
.head { align-items: flex-end; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; }
.head p { margin: 6px 0 0; max-width: 64ch; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
h2 { font-size: 18px; margin: 0; }
.new { display: flex; flex-wrap: wrap; gap: 8px; }
.new .inp { font-size: 15px; height: 42px; width: 220px; }
.new .sel { width: auto; }
.two { align-items: start; display: grid; gap: 24px; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); }
.tabs { border-bottom: 1px solid var(--line-soft); display: flex; gap: 4px; padding: 8px 8px 0; }
.tabs button { background: none; border: 0; border-bottom: 2px solid transparent; color: var(--quarry); cursor: pointer; font: inherit; font-size: 14px; font-weight: 600; padding: 8px 10px; }
.tabs button.on { border-color: var(--text); color: var(--text); }
.tabs .n { color: var(--muted); font-weight: 500; margin-left: 4px; }
.list { list-style: none; margin: 0; padding: 6px; }
.list li { border-radius: var(--radius); }
.list li.on { background: var(--mist); }
.pick { align-items: center; background: none; border: 0; color: var(--quarry); cursor: pointer; display: flex; font: inherit; gap: 12px; padding: 10px; text-align: left; width: 100%; }
.txt { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.txt b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.thumb { background: #dce4df; border-radius: 6px; flex: none; height: 52px; object-fit: cover; width: 52px; }
.thumb.date { align-items: center; display: flex; flex-direction: column; justify-content: center; }
.thumb.date b { font-size: 18px; line-height: 1; }
.thumb.date small { font-size: 11px; font-weight: 700; text-transform: uppercase; }
.empty { padding: 16px; }
.small { font-size: 13px; }
.box { display: flex; flex-direction: column; gap: 14px; padding: 20px; }
.row-between { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; }
.row { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; }
.fields { display: flex; flex-direction: column; gap: 16px; }
.inp { font-size: 15px; height: 42px; }
.inp.short { max-width: 200px; }
textarea.inp { height: auto; line-height: 1.5; padding: 10px 12px; }
.addr { align-items: center; display: flex; gap: 4px; }
.addr .inp { flex: 1; }
.pair { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.lb { font-size: 14px; font-weight: 600; }
.group { border: 0; border-top: 1px solid var(--line-soft); display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 14px 0 0; }
.group legend { font-size: 15px; font-weight: 700; padding: 0; }
.seg { display: inline-flex; gap: 6px; }
.seg label { align-items: center; border: 1px solid var(--line); border-radius: 999px; cursor: pointer; display: inline-flex; font-size: 14px; font-weight: 600; gap: 6px; padding: 8px 14px; }
.seg label.on { background: var(--quarry); border-color: var(--quarry); color: var(--white); }
.seg input { accent-color: var(--white); margin: 0; }
.when-row { align-items: center; display: grid; gap: 8px; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) auto minmax(0, 1fr) 32px; }
.when-row.times { grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) 32px; max-width: 420px; }
.days { display: flex; flex-wrap: wrap; gap: 6px; }
.days button { background: var(--white); border: 1px solid var(--line); border-radius: var(--radius); color: var(--quarry); cursor: pointer; font: inherit; font-size: 14px; font-weight: 600; min-height: 40px; min-width: 52px; }
.days button.on { background: var(--quarry); border-color: var(--quarry); color: var(--white); }
.skips { display: flex; flex-wrap: wrap; gap: 6px; }
.skip { align-items: center; background: var(--mist); border-radius: 999px; display: inline-flex; font-size: 13px; gap: 4px; padding: 4px 6px 4px 12px; }
.skip button { background: none; border: 0; cursor: pointer; font-size: 12px; height: 24px; width: 24px; }
.next-dates { background: var(--mist); border-radius: var(--radius); display: flex; flex-direction: column; gap: 6px; padding: 12px 14px; }
.next-dates ul { display: flex; flex-direction: column; gap: 4px; list-style: none; margin: 0; padding: 0; }
.next-dates li { display: flex; flex-wrap: wrap; font-size: 14px; gap: 10px; justify-content: space-between; }
.next-dates p { margin: 0; }
.ib { align-items: center; background: transparent; border: 0; border-radius: var(--radius); color: var(--quarry); cursor: pointer; display: inline-flex; height: 32px; justify-content: center; width: 32px; }
.ib:hover { background: var(--white); }
.img-row { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
.cover { border-radius: 4px; height: 64px; object-fit: cover; width: 96px; }
.check { align-items: center; display: flex; font-size: 14px; gap: 8px; }
.self-start { align-self: flex-start; }
.del-link { color: var(--danger); }
.confirm { align-items: center; background: #fbeceb; border-radius: var(--radius); display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; padding: 12px 14px; }
.del { background: var(--danger); color: var(--white); }
.col { display: flex; flex-direction: column; gap: 24px; min-width: 0; }
.seg-sm { display: inline-flex; gap: 4px; }
.seg-sm button { background: none; border: 1px solid var(--line); border-radius: 999px; color: var(--quarry); cursor: pointer; font: inherit; font-size: 13px; font-weight: 600; padding: 5px 12px; }
.seg-sm button.on { background: var(--quarry); border-color: var(--quarry); color: var(--white); }
.dates { border: 1px solid var(--line-soft); border-radius: var(--radius); list-style: none; margin: 0; padding: 0; }
.dates > li + li { border-top: 1px solid var(--line-soft); }
.dates > li.open { background: var(--mist); }
.date-row { align-items: center; background: none; border: 0; color: var(--quarry); cursor: pointer; display: flex; flex-wrap: wrap; font: inherit; gap: 4px 12px; justify-content: space-between; padding: 12px 14px; text-align: left; width: 100%; }
.date-body { display: flex; flex-direction: column; gap: 10px; padding: 0 14px 14px; }
.date-body > p { margin: 0; }
.people { display: flex; flex-direction: column; list-style: none; margin: 0; padding: 0; }
.people li { align-items: center; background: var(--white); border-radius: var(--radius); display: grid; gap: 10px; grid-template-columns: minmax(0, 1fr) auto auto auto; padding: 10px 12px; }
.people li + li { margin-top: 6px; }
.people li.gone { opacity: .6; }
.who { display: flex; flex-direction: column; min-width: 0; }
.who .name { color: var(--quarry); font-weight: 600; }
.who .small { overflow-wrap: anywhere; }
.pill { border-radius: 999px; font-size: 12px; font-weight: 700; padding: 3px 9px; }
.pill.held { background: #f6ecd2; color: #6b4e0f; }
.pill.confirmed { background: color-mix(in srgb, var(--ok) 16%, transparent); color: var(--ok-text); }
.pill.released { background: var(--mist); color: var(--muted); }
.acts { display: flex; gap: 4px; }
.err { color: var(--danger); margin: 0; }
@media (max-width: 700px) { .people li { grid-template-columns: minmax(0, 1fr) auto; } .acts { grid-column: 1 / -1; } }
@media (max-width: 1100px) { .two { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 600px) { .pair, .when-row { grid-template-columns: minmax(0, 1fr); } .when-row .muted { display: none; } }
</style>
