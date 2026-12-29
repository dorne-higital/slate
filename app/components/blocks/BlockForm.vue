<script setup lang="ts">
const props = defineProps<{
    eyebrow?: string, heading?: string, intro?: string, formId?: string, layout?: string, labels?: string, box?: string
    display?: string, chatName?: string, chatStatus?: string, chatAvatar?: string
    side?: string, sideHeading?: string, sideText?: string, sideButtonLabel?: string, sideButtonUrl?: string, sideButton2Label?: string, sideButton2Url?: string
    nextStepsHeading?: string, nextSteps?: string, sideNote?: string
}>()

// The page (public site or editor) provides the forms its blocks use, and whether this is a preview
const forms = inject<Ref<Record<string, FormDefinition>>>('siteForms', ref({}))
const preview = inject<boolean>('blockPreview', false)
const form = computed(() => (props.formId ? forms.value[props.formId] : undefined))
const boxed = computed(() => choice('form', 'box', props.box) === 'card')

// Text answers are strings; a files question's answer is the list of upload ids
const answers = reactive<Record<string, any>>({})
const uploading = ref(0)
// Dropdowns start on “Choose…” rather than blank
watchEffect(() => { for (const f of form.value?.fields ?? []) if (f.kind === 'select' && answers[f.id] === undefined) answers[f.id] = '' })
const website = ref('')
const startedAt = ref(0)
const state = ref<'idle' | 'sending' | 'sent'>('idle')
const error = ref('')
const errorField = ref<string | null>(null)
const thanks = ref('')
const route = useRoute()
const uid = useId()

// On an event page: which date (when there's more than one) and how many places (when places are limited)
const siteEvent = inject<Ref<EventPageInfo | null>>('siteEvent', ref(null))
const ev = computed(() => siteEvent.value)
const evYear = ukNow().slice(0, 4)
const evOptions = computed(() => (ev.value?.upcoming ?? []).slice(0, 200).map((o) => {
    const p = dateParts(o.date)
    return {
        key: o.key, date: o.date, left: o.left, month: o.date.slice(0, 7), monthName: `${p.monthLong}${p.year !== evYear ? ` ${p.year}` : ''}`,
        weekday: p.weekday, day: p.day, mon: p.month, time: formatTimes(o.start, o.end),
        placesNote: o.left === null ? '' : o.left === 0 ? 'Full' : `${o.left} left`,
        label: occurrenceLabel(o, evYear)
    }
}))
// The next few dates as boxes; the rest a month at a time under "Choose a later date"
const EV_FIRST = 6
const evFirst = computed(() => evOptions.value.slice(0, EV_FIRST))
const evLater = computed(() => evOptions.value.slice(EV_FIRST))
const evLaterMonths = computed(() => [...new Map(evLater.value.map(o => [o.month, o.monthName])).entries()].map(([key, name]) => ({ key, name })))
const evLaterOpen = ref(false)
const evLaterMonth = ref('')
const evLaterShown = computed(() => evLater.value.filter(o => o.month === (evLaterMonth.value || evLaterMonths.value[0]?.key)))
// Later dates go one box per day; a day with several sessions shows its times once picked
const evLaterDays = computed(() => {
    const days = new Map<string, typeof evLater.value>()
    for (const o of evLaterShown.value) days.set(o.date, [...(days.get(o.date) ?? []), o])
    return [...days.entries()].map(([date, opts]) => ({
        date, weekday: opts[0]!.weekday, day: opts[0]!.day, mon: opts[0]!.mon, opts,
        full: opts.every(o => o.left === 0),
        note: opts.length > 1 ? `${opts.length} times` : (opts[0]!.time || opts[0]!.placesNote)
    }))
})
const evLaterDay = ref('')
const evDayOpts = computed(() => evLaterDays.value.find(d => d.date === evLaterDay.value)?.opts ?? [])
function pickLaterDay(d: { date: string, opts: { key: string, left: number | null }[] }) {
    evLaterDay.value = d.date
    const open = d.opts.filter(o => o.left !== 0)
    if (open.length === 1) evKey.value = open[0]!.key
    else if (!d.opts.some(o => o.key === evKey.value)) evKey.value = ''
}
function openLater() {
    evLaterOpen.value = !evLaterOpen.value
    if (!evLaterMonth.value) evLaterMonth.value = evLaterMonths.value[0]?.key ?? ''
}
const evFinished = computed(() => !!ev.value && !ev.value.upcoming.length)
const evFull = computed(() => !!ev.value && !evFinished.value && evOptions.value.every(o => o.left === 0))
const asked = typeof route.query.date === 'string' ? route.query.date : ''
const evKey = ref(evOptions.value.find(o => o.key === asked && o.left !== 0)?.key ?? (evOptions.value.length === 1 ? evOptions.value[0]!.key : ''))
const evPlaces = ref(1)
const evChosen = computed(() => evOptions.value.find(o => o.key === evKey.value))
// A date picked from a link (?date=) that's further off opens the later dates on its month
if (evKey.value && !evFirst.value.some(o => o.key === evKey.value)) {
    evLaterOpen.value = true
    evLaterMonth.value = evChosen.value?.month ?? ''
    evLaterDay.value = evChosen.value?.date ?? ''
}
const evMax = computed(() => Math.min(EVENT_MAX_PLACES_EACH, evChosen.value?.left ?? EVENT_MAX_PLACES_EACH) || 1)
watch(evMax, (m) => { if (evPlaces.value > m) evPlaces.value = m })

// The earliest day a date question offers: today, on the visitor's own clock (set after load, so the server's day doesn't show)
const minDate = ref('')
onMounted(() => {
    startedAt.value = Date.now()
    const d = new Date()
    minDate.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    void prefillCustomer()
})

// Customer accounts: a signed-in customer's name, email and phone go into the questions still empty. Only asked for
// when the initials cookie says someone is signed in, so other visitors never wake the database
const siteCustomers = inject<Ref<{ prefill: boolean } | null>>('siteCustomers', ref(null))
async function prefillCustomer() {
    if (preview || !siteCustomers.value?.prefill || !form.value || !/(?:^|;\s*)slate_customer_hi=/.test(document.cookie)) return
    const me = await $fetch<{ customer: { name: string, email: string, phone: string } }>('/api/public/account/me').catch(() => null)
    if (!me) return
    const fields = form.value.fields
    const nameField = fields.find(f => f.kind === 'text' && /name/i.test(f.label))
    const fill = (id: string | undefined, v: string) => {
        if (id && v && !String(answers[id] ?? '').trim()) answers[id] = v
    }
    fill(nameField?.id, me.customer.name)
    fill(fields.find(f => f.kind === 'email')?.id, me.customer.email)
    fill(fields.find(f => f.kind === 'phone')?.id, me.customer.phone)
}
// A date question's answer is "start" or "start/end" (shared/utils/forms.ts readDateAnswer)
const datePart = (id: string, i: 0 | 1) => String(answers[id] ?? '').split('/')[i] ?? ''
function setDatePart(id: string, i: 0 | 1, e: Event) {
    const parts = [datePart(id, 0), datePart(id, 1)]
    parts[i] = (e.target as HTMLInputElement).value
    // An end date before a new start date is cleared rather than left wrong
    if (i === 0 && parts[1] && parts[0] && parts[1] < parts[0]) parts[1] = ''
    answers[id] = parts[1] ? parts.join('/') : parts[0]
}

// Steps: questions between step breaks. One step at a time; each step's answers are checked before moving on.
const steps = computed(() => form.value ? formSteps(form.value.fields) : [])
const step = ref(0)
const isLast = computed(() => step.value >= steps.value.length - 1)
// Two columns: short answers on the left; long answers, files and the button on the right (one-step forms only)
const twoCols = computed(() => choice('form', 'layout', props.layout) === 'two' && steps.value.length === 1)
const LONG = ['textarea', 'files']
const columns = computed(() => {
    const fields = steps.value[step.value]?.fields ?? []
    return twoCols.value ? [fields.filter(f => !LONG.includes(f.kind)), fields.filter(f => LONG.includes(f.kind))] : [fields]
})
const smallLabels = computed(() => choice('form', 'labels', props.labels) === 'small')
const formEl = ref<HTMLFormElement | null>(null)
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
function checkStep(i: number) {
    if (i === 0 && ev.value && evOptions.value.length > 1 && !evKey.value) return { fieldId: 'event-date', message: 'Please choose a date.' }
    if (i === 0 && evChosen.value?.left === 0) return { fieldId: 'event-date', message: 'That date is full. Please choose another.' }
    for (const f of steps.value[i]?.fields ?? []) {
        if (f.kind === 'files') {
            if (f.required && !(answers[f.id] ?? []).length) return { fieldId: f.id, message: `Please add at least one file to “${f.label}”.` }
            continue
        }
        if (f.kind === 'date') {
            const v = String(answers[f.id] ?? '').trim()
            if (!datePart(f.id, 0)) {
                if (f.required) return { fieldId: f.id, message: `Please fill in “${f.label}”.` }
                continue
            }
            const read = readDateAnswer(v, !!f.range)
            if (!read.ok) return { fieldId: f.id, message: read.message }
            continue
        }
        const v = String(answers[f.id] ?? '').trim()
        if (f.required && !v) return { fieldId: f.id, message: `Please fill in “${f.label}”.` }
        if (v && f.kind === 'email' && !EMAIL.test(v)) return { fieldId: f.id, message: 'That email address doesn’t look right.' }
    }
    return null
}
function focusField(id: string) {
    nextTick(() => document.getElementById(`${uid}-${id}`)?.focus())
}
function next() {
    const problem = checkStep(step.value)
    error.value = problem?.message ?? ''
    errorField.value = problem?.fieldId ?? null
    if (problem) return focusField(problem.fieldId)
    step.value++
    nextTick(() => formEl.value?.querySelector<HTMLElement>('input, textarea, select')?.focus())
}
function back() {
    error.value = ''
    errorField.value = null
    step.value = Math.max(0, step.value - 1)
}
function onSubmit() {
    if (!isLast.value) return next()
    const problem = checkStep(step.value)
    if (problem) {
        error.value = problem.message
        errorField.value = problem.fieldId
        return focusField(problem.fieldId)
    }
    submit()
}

/** Sends the answers (used by the normal form and the chat alike) */
async function post(): Promise<{ ok: true, message: string } | { ok: false, message: string, fieldId: string | null }> {
    if (preview || !form.value) return { ok: false, message: 'This is a preview, so nothing is sent.', fieldId: null }
    try {
        const res = await $fetch<{ message: string }>(`/api/public/forms/${form.value.id}`, {
            method: 'POST',
            body: { answers, website: website.value, startedAt: startedAt.value, page: route.path, ...(ev.value ? { event: { key: evKey.value, places: evPlaces.value } } : {}) }
        })
        return { ok: true, message: res.message }
    } catch (err) {
        const e = err as { data?: { statusMessage?: string, data?: { fieldId?: string } } }
        return { ok: false, message: e.data?.statusMessage ?? 'Something went wrong sending that. Please try again.', fieldId: e.data?.data?.fieldId ?? null }
    }
}

async function submit() {
    if (preview || !form.value) return
    if (uploading.value) {
        error.value = 'Your files are still attaching. Send again in a moment.'
        return
    }
    state.value = 'sending'
    error.value = ''
    errorField.value = null
    const res = await post()
    if (res.ok) {
        thanks.value = res.message
        state.value = 'sent'
        return
    }
    error.value = res.message
    errorField.value = res.fieldId
    // Show the step the server's complaint is about
    const at = steps.value.findIndex(st => st.fields.some(f => f.id === errorField.value))
    if (at >= 0) step.value = at
    state.value = 'idle'
}

// Show as a chat (if the form can be one); visitors can switch to the normal form and back
const chatWanted = computed(() => choice('form', 'display', props.display) === 'chat')
const asChat = ref(true)
const chatting = computed(() => chatWanted.value && asChat.value && !!form.value && canChat(form.value.fields) && !ev.value)
function useForm() {
    asChat.value = false
    nextTick(() => formEl.value?.querySelector<HTMLElement>('input, textarea, select')?.focus())
}

// Cards beside the form
const withSide = computed(() => choice('form', 'side', props.side) === 'cards')
const steps2 = computed(() => (props.nextSteps ?? '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 6).map((line) => {
    const m = /^([^.]{1,60}\.)\s+(.+)$/.exec(line)
    return m ? { title: m[1]!, text: m[2]! } : { title: '', text: line }
}))
</script>

<template>
    <section class="blk">
        <div class="blk-inner" :class="{ narrow: !twoCols && !withSide, 'blk-card': boxed, boxed, 'has-side': withSide }">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" />
            <RichText :text="intro" :full="false" class="blk-muted" />

            <div :class="{ 'side-grid': withSide }">
            <div class="main-col">
            <div v-if="!form" class="missing">
                {{ preview ? 'Pick a form for this block in the settings on the right.' : '' }}
            </div>

            <FormChat v-else-if="chatting" :form="form" :answers="answers" :send="post" :name="chatName" :status="chatStatus" :avatar="chatAvatar" :preview="preview" @switch="useForm" />

            <p v-else-if="evFinished" class="sent" role="status">This event has finished, so it isn’t taking enquiries.</p>
            <p v-else-if="evFull" class="sent" role="status">Every date is full at the moment. Please check back, as places sometimes come free.</p>

            <div v-else-if="state === 'sent'" class="sent" role="status">
                <b>Sent</b>
                <p>{{ thanks }}</p>
            </div>

            <form v-else ref="formEl" class="frm" :class="{ two: twoCols, small: smallLabels }" novalidate @submit.prevent="onSubmit">
                <div v-if="steps.length > 1" class="progress">
                    <span class="progress-text">Step {{ step + 1 }} of {{ steps.length }}<template v-if="steps[step]?.title"> · <b>{{ steps[step]!.title }}</b></template></span>
                    <span class="bar" aria-hidden="true"><i :style="{ width: `${((step + 1) / steps.length) * 100}%` }" /></span>
                </div>
                <div v-if="ev && step === 0 && (evOptions.length > 1 || ev.meta.places)" class="ev-pick">
                    <fieldset v-if="evOptions.length > 1" class="fld ev-dates" :aria-invalid="errorField === 'event-date'">
                        <legend>Which date?</legend>
                        <div class="ev-boxes">
                            <label v-for="(o, i) in evFirst" :key="o.key" class="ev-box" :class="{ on: evKey === o.key, full: o.left === 0 }">
                                <input :id="i === 0 ? `${uid}-event-date` : undefined" v-model="evKey" type="radio" :name="`${uid}-event-date`" :value="o.key" :disabled="o.left === 0" :aria-label="`${o.label}${o.placesNote ? `, ${o.placesNote}` : ''}`">
                                <small>{{ o.weekday }}</small>
                                <b>{{ o.day }} {{ o.mon }}</b>
                                <span v-if="o.time" class="ev-time">{{ o.time }}</span>
                                <span v-if="o.placesNote" class="ev-left">{{ o.placesNote }}</span>
                            </label>
                        </div>
                        <template v-if="evLater.length">
                            <button type="button" class="linkbtn ev-more" :aria-expanded="evLaterOpen" @click="openLater">{{ evLaterOpen ? 'Hide later dates' : 'Choose a later date' }}</button>
                            <div v-if="evLaterOpen" class="ev-later">
                                <div class="ev-months" role="group" aria-label="Month">
                                    <button v-for="m in evLaterMonths" :key="m.key" type="button" :class="{ on: (evLaterMonth || evLaterMonths[0]?.key) === m.key }" :aria-pressed="(evLaterMonth || evLaterMonths[0]?.key) === m.key" @click="evLaterMonth = m.key; evLaterDay = ''">{{ m.name }}</button>
                                </div>
                                <div class="ev-boxes days">
                                    <button
                                        v-for="d in evLaterDays" :key="d.date" type="button" class="ev-box"
                                        :class="{ on: evLaterDay === d.date, full: d.full }" :disabled="d.full" :aria-pressed="evLaterDay === d.date"
                                        :aria-label="`${formatDate(d.date, evYear, true)}${d.full ? ', full' : `, ${d.note}`}`" @click="pickLaterDay(d)"
                                    >
                                        <small>{{ d.weekday }}</small>
                                        <b>{{ d.day }} {{ d.mon }}</b>
                                        <span class="ev-left">{{ d.full ? 'Full' : d.note }}</span>
                                    </button>
                                </div>
                                <div v-if="evDayOpts.length > 1" class="ev-times" role="radiogroup" :aria-label="`Times on ${formatDate(evLaterDay, evYear, true)}`">
                                    <label v-for="o in evDayOpts" :key="o.key" class="ev-time-opt" :class="{ on: evKey === o.key, full: o.left === 0 }">
                                        <input v-model="evKey" type="radio" :name="`${uid}-event-date`" :value="o.key" :disabled="o.left === 0">
                                        {{ o.time || 'All day' }}<small v-if="o.placesNote"> · {{ o.placesNote }}</small>
                                    </label>
                                </div>
                            </div>
                        </template>
                        <p v-if="evChosen" class="ev-chosen" role="status">You’ve picked <b>{{ evChosen.label }}</b></p>
                    </fieldset>
                    <p v-else-if="evOptions[0]" class="ev-one"><b>Date:</b> {{ evOptions[0].label }}</p>
                    <div v-if="ev.meta.places" class="fld">
                        <label :for="`${uid}-event-places`">How many places?</label>
                        <select :id="`${uid}-event-places`" v-model.number="evPlaces" :aria-invalid="errorField === 'event-places'">
                            <option v-for="n in evMax" :key="n" :value="n">{{ n }}</option>
                        </select>
                    </div>
                </div>
                <div class="cols">
                <div v-for="(col, ci) in columns" :key="ci" class="col">
                <div v-for="f in col" :key="f.id" class="fld">
                    <label :for="`${uid}-${f.id}`">{{ f.label }}<span v-if="!f.required" class="opt"> (optional)</span></label>
                    <textarea v-if="f.kind === 'textarea'" :id="`${uid}-${f.id}`" v-model="answers[f.id]" rows="5" :required="f.required" :aria-invalid="errorField === f.id" />
                    <FormFilesInput v-else-if="f.kind === 'files'" :id="`${uid}-${f.id}`" v-model="answers[f.id]" v-model:busy="uploading" :form-id="form.id" :required="f.required" :invalid="errorField === f.id" :preview="preview" />
                    <div v-else-if="f.kind === 'date'" class="dates" :class="{ range: f.range }">
                        <span class="date-part">
                            <small v-if="f.range" aria-hidden="true">From</small>
                            <input :id="`${uid}-${f.id}`" type="date" :min="minDate || undefined" :value="datePart(f.id, 0)" :required="f.required" :aria-invalid="errorField === f.id" @input="setDatePart(f.id, 0, $event)">
                        </span>
                        <span v-if="f.range" class="date-part">
                            <small aria-hidden="true">To <span class="opt">(if more than a day)</span></small>
                            <input type="date" :min="datePart(f.id, 0) || minDate || undefined" :value="datePart(f.id, 1)" :aria-label="`${f.label}: end date, if more than a day`" :aria-invalid="errorField === f.id" @input="setDatePart(f.id, 1, $event)">
                        </span>
                    </div>
                    <select v-else-if="f.kind === 'select'" :id="`${uid}-${f.id}`" v-model="answers[f.id]" :required="f.required" :aria-invalid="errorField === f.id">
                        <option value="">Choose…</option>
                        <option v-for="o in f.options" :key="o" :value="o">{{ o }}</option>
                    </select>
                    <input
                        v-else
                        :id="`${uid}-${f.id}`"
                        v-model="answers[f.id]"
                        :type="f.kind === 'email' ? 'email' : f.kind === 'phone' ? 'tel' : 'text'"
                        :autocomplete="f.kind === 'email' ? 'email' : f.kind === 'phone' ? 'tel' : undefined"
                        :required="f.required"
                        :aria-invalid="errorField === f.id"
                    >
                </div>
                <div v-if="twoCols && ci === columns.length - 1" class="actions">
                    <button class="blk-btn wide" type="submit" :disabled="state === 'sending'">{{ state === 'sending' ? 'Sending…' : uploading ? 'Attaching files…' : form.submitLabel }}</button>
                </div>
                </div>
                </div>
                <!-- Left empty by people; bots fill it in -->
                <div class="hp" aria-hidden="true">
                    <label :for="`${uid}-website`">Website</label>
                    <input :id="`${uid}-website`" v-model="website" type="text" tabindex="-1" autocomplete="off">
                </div>
                <p v-if="error" class="err" role="alert">{{ error }}</p>
                <div v-if="!twoCols" class="actions">
                    <button v-if="step > 0" class="blk-btn outline" type="button" @click="back">Back</button>
                    <button class="blk-btn" type="submit" :disabled="state === 'sending' || (preview && isLast)">{{ !isLast ? 'Next' : state === 'sending' ? 'Sending…' : uploading ? 'Attaching files…' : form.submitLabel }}</button>
                </div>
                <p v-if="chatWanted && canChat(form.fields)" class="switch">Rather just chat? <button type="button" class="linkbtn" @click="asChat = true">Switch back to chat</button></p>
            </form>
            </div>

            <aside v-if="withSide" class="side" aria-label="Other ways to get in touch">
                <div v-if="sideHeading || sideText || sideButtonLabel" class="side-card t1">
                    <h3 v-if="sideHeading" class="side-h">{{ sideHeading }}</h3>
                    <p v-if="sideText">{{ sideText }}</p>
                    <div v-if="sideButtonLabel || sideButton2Label" class="side-btns">
                        <a v-if="sideButtonLabel" class="blk-btn small dark" :href="sideButtonUrl || '#'" :target="/^https?:/.test(sideButtonUrl || '') ? '_blank' : undefined" :rel="/^https?:/.test(sideButtonUrl || '') ? 'noopener' : undefined">{{ sideButtonLabel }}</a>
                        <a v-if="sideButton2Label" class="blk-btn small outline" :href="sideButton2Url || '#'" :target="/^https?:/.test(sideButton2Url || '') ? '_blank' : undefined" :rel="/^https?:/.test(sideButton2Url || '') ? 'noopener' : undefined">{{ sideButton2Label }}</a>
                    </div>
                </div>
                <div v-if="steps2.length" class="side-card plain">
                    <h3 v-if="nextStepsHeading" class="side-h">{{ nextStepsHeading }}</h3>
                    <ol class="next">
                        <li v-for="(st, i) in steps2" :key="i"><span class="num" :class="`t${(i % 4) + 1}`">{{ String(i + 1).padStart(2, '0') }}</span><span><b v-if="st.title">{{ st.title }}</b> {{ st.text }}</span></li>
                    </ol>
                </div>
                <div v-if="sideNote" class="side-card t3 note"><i class="dot" aria-hidden="true" />{{ sideNote }}</div>
            </aside>
            </div>
        </div>
    </section>
</template>

<style scoped>
.narrow { max-width: 720px; }
/* On a card: the form sits on a white panel with a soft shadow, a little narrower than the page */
.boxed { background: #fff; padding: clamp(24px, 4cqi, 44px); width: calc(100% - 48px); }
.boxed.narrow { max-width: 760px; }
.frm { display: flex; flex-direction: column; gap: 18px; }
.fld { display: flex; flex-direction: column; gap: 8px; }
.fld label { color: var(--site-heading); font-size: 15px; font-weight: 600; }
.opt { color: var(--site-muted); font-weight: 400; }
.fld input, .fld textarea, .fld select {
    background: var(--site-bg);
    border: 1.5px solid color-mix(in srgb, var(--site-text) 35%, transparent);
    border-radius: min(var(--site-radius), 8px);
    color: var(--site-text);
    font: inherit;
    font-size: 16px;
    padding: 12px 14px;
    width: 100%;
}
.fld input:focus, .fld textarea:focus, .fld select:focus { border-color: var(--site-primary); outline: 2px solid color-mix(in srgb, var(--site-primary) 30%, transparent); }
.fld [aria-invalid="true"] { border-color: #a3261b; }
.fld textarea { resize: vertical; }
/* From and To side by side when there's room, each on its own line on phones and in narrow columns (phone date boxes don't shrink) */
.dates.range { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr)); }
.date-part { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.date-part small { color: var(--site-muted); font-size: 13px; }
/* iPhone Safari gives date boxes a fixed natural width that ignores width: 100% unless its own styling is off */
.fld input[type="date"] { -webkit-appearance: none; appearance: none; box-sizing: border-box; display: block; max-width: 100%; min-height: 50px; min-width: 0; width: 100%; }
.fld input[type="date"]::-webkit-date-and-time-value { min-height: 1.4em; text-align: left; }
.hp { height: 1px; left: -10000px; overflow: hidden; position: absolute; width: 1px; }
.err { color: #a3261b; font-size: 15px; }
.progress { display: flex; flex-direction: column; gap: 8px; }
.progress-text { color: var(--site-muted); font-size: 14px; }
.progress-text b { color: var(--site-heading); }
.bar { background: color-mix(in srgb, var(--site-text) 12%, transparent); border-radius: 999px; display: block; height: 6px; overflow: hidden; }
.bar i { background: var(--site-primary); border-radius: 999px; display: block; height: 100%; transition: width .3s; }
.actions { display: flex; flex-wrap: wrap; gap: 12px; }
.cols { display: contents; }
.ev-pick { display: flex; flex-direction: column; gap: 18px; }
.ev-one { color: var(--site-heading); margin: 0; }
.ev-pick .fld select { max-width: 160px; }
.ev-dates { border: 0; margin: 0; min-width: 0; padding: 0; }
.ev-dates legend { color: var(--site-heading); font-size: 15px; font-weight: 600; margin-bottom: 8px; padding: 0; }
.ev-boxes { display: grid; gap: 10px; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.ev-time { white-space: nowrap; }
.ev-box { align-items: flex-start; background: var(--site-bg); border: 1.5px solid color-mix(in srgb, currentcolor 18%, transparent); border-radius: var(--site-card-radius, 12px); color: var(--site-heading); cursor: pointer; display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; position: relative; }
.ev-box input { height: 1px; opacity: 0; position: absolute; width: 1px; }
.ev-box small { color: var(--site-muted); font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.ev-box b { font-family: var(--site-heading-font); font-size: 19px; line-height: 1.15; }
.ev-time { font-size: 14px; }
.ev-left { color: var(--site-muted); font-size: 13px; font-weight: 600; }
.ev-box:hover:not(.full) { border-color: var(--site-primary); }
.ev-box:has(input:focus-visible) { outline: 2px solid var(--site-primary); outline-offset: 2px; }
.ev-box.on { background: var(--site-primary); border-color: var(--site-primary); color: var(--site-primary-text); }
.ev-box.on b, .ev-box.on .ev-time { color: inherit; }
.ev-box.on small, .ev-box.on .ev-left { color: inherit; opacity: .85; }
button.ev-box { font: inherit; text-align: left; }
.ev-boxes.days { grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); }
.ev-times { display: flex; flex-wrap: wrap; gap: 8px; }
.ev-time-opt { align-items: center; border: 1.5px solid color-mix(in srgb, currentcolor 18%, transparent); border-radius: 999px; color: var(--site-heading); cursor: pointer; display: inline-flex; font-size: 15px; font-weight: 600; gap: 4px; min-height: 44px; padding: 6px 16px; position: relative; }
.ev-time-opt input { height: 1px; opacity: 0; position: absolute; width: 1px; }
.ev-time-opt small { color: var(--site-muted); font-weight: 500; }
.ev-time-opt.on { background: var(--site-primary); border-color: var(--site-primary); color: var(--site-primary-text); }
.ev-time-opt.on small { color: inherit; opacity: .85; }
.ev-time-opt.full { cursor: default; opacity: .5; }
.ev-time-opt:has(input:focus-visible) { outline: 2px solid var(--site-primary); outline-offset: 2px; }
.ev-box.full { cursor: default; opacity: .5; }
.ev-dates[aria-invalid="true"] .ev-box:not(.full) { border-color: #a3261b; }
.ev-more { align-self: flex-start; margin-top: 12px; }
.ev-later { display: flex; flex-direction: column; gap: 12px; margin-top: 10px; }
.ev-months { display: flex; flex-wrap: wrap; gap: 8px; }
.ev-months button { background: var(--site-bg); border: 1.5px solid color-mix(in srgb, currentcolor 15%, transparent); border-radius: 999px; color: var(--site-heading); cursor: pointer; font: inherit; font-size: 14px; font-weight: 600; min-height: 40px; padding: 6px 14px; }
.ev-months button.on { background: var(--site-heading); border-color: var(--site-heading); color: var(--site-bg); }
.ev-chosen { color: var(--site-heading); font-size: 15px; margin: 12px 0 0; }
@container site (max-width: 600px) { .ev-boxes { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ev-boxes.days { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.col { display: flex; flex-direction: column; gap: 18px; }
.two .cols { display: grid; gap: 18px 32px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.two .fld textarea { min-height: 150px; }
.blk-btn.wide { text-align: center; width: 100%; }
.small .fld label { font-size: 12px; font-weight: 500; letter-spacing: .04em; text-transform: uppercase; }
.small .fld { gap: 4px; }
@container site (max-width: 700px) { .two .cols { grid-template-columns: minmax(0, 1fr); } }
.blk-btn { border: 0; cursor: pointer; font: inherit; font-weight: 700; }
.blk-btn:disabled { cursor: default; opacity: .7; }
.sent { background: var(--site-surface); border-radius: var(--site-card-radius); display: flex; flex-direction: column; gap: 6px; padding: 24px; }
.sent b { font-size: 19px; }
.missing:empty { display: none; }
.switch { font-size: 15px; margin: 0; }
.linkbtn { background: none; border: 0; color: var(--site-heading); cursor: pointer; font: inherit; font-weight: 600; padding: 0; text-decoration: underline; text-underline-offset: 3px; }
.linkbtn:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 3px; }
/* Cards beside the form: the form or chat on the left, the cards on the right (underneath on phones) */
.side-grid { align-items: start; display: grid; gap: 32px; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); }
.main-col { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.side { display: grid; gap: 16px; }
.side-card { background: var(--site-bg); border: var(--site-card-border, 0); border-radius: calc(var(--site-card-radius) + 6px); box-shadow: var(--site-card-ring, none); color: var(--site-heading); display: flex; flex-direction: column; gap: 10px; padding: 24px; }
.side-card.t1 { background: var(--site-tint-1, var(--site-surface)); color: var(--site-tint-1-heading, var(--site-heading)); }
.side-card.t3 { background: var(--site-tint-3, var(--site-surface)); color: var(--site-tint-3-heading, var(--site-heading)); }
.side-card.plain { background: var(--site-bg); }
.side-card p { font-size: 15px; }
.side-h { font-family: var(--site-heading-font); font-size: 24px; font-weight: var(--site-heading-weight, 800); letter-spacing: var(--site-heading-tracking, -.02em); line-height: 1.1; margin: 0; }
.side-btns { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
.blk-btn.small { font-size: 14px; padding: 10px 16px; }
.blk-btn.dark { --btn-bg: var(--site-dark); --btn-text: var(--site-on-dark); --btn-hover-bg: var(--site-primary); --btn-hover-text: var(--site-primary-text); }
.side .blk-btn.outline { --btn-outline: currentcolor; --btn-outline-hover-text: currentcolor; }
.next { display: grid; font-size: 15px; gap: 12px; list-style: none; margin: 0; padding: 0; }
.next li { display: flex; gap: 12px; line-height: 1.5; }
.num { align-self: start; border: 1.5px solid currentcolor; border-radius: 8px; flex: none; font-family: var(--site-eyebrow-font, inherit); font-size: 13px; padding: 2px 8px; }
.num.t1 { background: var(--site-tint-1, transparent); }
.num.t2 { background: var(--site-tint-2, transparent); }
.num.t3 { background: var(--site-tint-3, transparent); }
.num.t4 { background: var(--site-tint-4, transparent); }
.note { align-items: center; flex-direction: row; font-weight: 600; gap: 12px; padding: 20px 24px; }
.dot { background: var(--site-primary); border-radius: 50%; flex: none; height: 12px; width: 12px; }
.has-side { max-width: var(--site-width, 1120px); }
@container site (max-width: 860px) { .side-grid { grid-template-columns: minmax(0, 1fr); } }
.missing { background: var(--site-surface); border: 2px dashed color-mix(in srgb, var(--site-text) 25%, transparent); border-radius: 8px; color: var(--site-muted); padding: 24px; text-align: center; }
</style>
