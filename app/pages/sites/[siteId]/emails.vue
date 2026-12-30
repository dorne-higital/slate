<script setup lang="ts">
definePageMeta({ layout: 'cms', middleware: 'auth' })
const route = useRoute()
const siteId = String(route.params.siteId)
const siteRole = useSiteRole(siteId)
const fetcher = useRequestFetch()
useHead({ title: 'Emails · Slate' })

const { data: site, refresh: refreshSite } = await useAsyncData(`site-${siteId}`, () => fetcher(`/api/sites/${siteId}`))
const isAdmin = computed(() => ROLE_RANK[siteRole.value] >= ROLE_RANK.admin)
const { me } = useMe()
// Customer account emails only show once the site has customer accounts on
const accountsOn = computed(() => !!me.value?.sites.find(x => x.id === siteId)?.customers)
const listedEmails = computed(() => CUSTOMER_EMAILS.filter(e => accountsOn.value || !ACCOUNT_EMAILS.includes(e.key)))

// Everything on this screen saves together
const draft = reactive({
    replyEmail: site.value?.replyEmail ?? '',
    formEmail: cleanFormEmail(site.value?.formEmail),
    emails: cleanSiteEmails(site.value?.emails)
})
const savedJson = ref(JSON.stringify(draft))
const dirty = computed(() => JSON.stringify(draft) !== savedJson.value)

type EmailPick = 'look' | 'formReply' | 'customerCancelled' | CustomerEmailKey
const picked = ref<EmailPick>(typeof route.query.email === 'string' && ['look', 'formReply', ...CUSTOMER_EMAILS.map(e => e.key)].includes(route.query.email) ? route.query.email as EmailPick : 'eventReceived')
const current = computed(() => (picked.value === 'look' || picked.value === 'formReply' || picked.value === 'customerCancelled' ? null : draft.emails.emails[picked.value]))
const currentInfo = computed(() => CUSTOMER_EMAILS.find(e => e.key === picked.value))
useRevealOnPhone(picked, '[aria-labelledby="ed-h"]', 800)
// The email the preview shows: the one being edited, or the first one when editing the look
const previewKey = computed<CustomerEmailKey>(() => (current.value ? picked.value as CustomerEmailKey : 'eventReceived'))

// ── Preview: the same renderer as the email that's sent, with made-up details ──
// The site's colours, with Slate's defaults for any it hasn't set (as the site itself shows them)
const theme = computed(() => ({ ...DEFAULT_THEME, ...Object.fromEntries(Object.entries(site.value?.theme ?? {}).filter(([, v]) => v)) }) as SiteTheme)
const brand = computed<EmailBrand>(() => {
    const business = cleanBusinessDetails(site.value?.business ?? {})
    return { name: site.value?.name ?? '', logo: theme.value.logo ?? '', theme: { primary: theme.value.primary, accent: theme.value.accent, dark: theme.value.dark }, phone: business.phone, address: business.address }
})
const sample = computed(() => sampleEmailContext(site.value?.name ?? '', site.value?.liveAddress))
const preview = computed(() => renderCustomerEmail(draft.emails.emails[previewKey.value], draft.emails.look, brand.value, sample.value))
// The form reply email to you, drawn as it'll arrive, with made-up answers
const sampleAnswers: Record<string, string> = { 'Your name': 'Alex Taylor', 'Email': 'alex@example.com', 'Message': 'Hello, this is an example message to show how replies look.' }
const formPreview = computed(() => formEmailParts(draft.formEmail, site.value?.name || 'Your site', { name: 'Contact', fields: [{ label: 'Your name', kind: 'text' }, { label: 'Email', kind: 'email' }] }, sampleAnswers, '/contact'))
const appOrigin = useRequestURL().origin
const formPreviewHtml = computed(() => {
    const p = formPreview.value
    const text = `${p.message}${p.message.includes('\n') ? '\n\n' : ' '}Reply to this email to answer them.`
    const button = p.button ? { label: 'Open in Slate', url: `${appOrigin}/sites/${siteId}/forms` } : null
    return draft.formEmail.look === 'site'
        ? renderSiteEmail({ subject: p.subject, heading: '', message: text, rows: Object.entries(sampleAnswers), button }, draft.emails.look, brand.value).html
        : renderEmail({ subject: p.subject, text, rows: Object.entries(sampleAnswers), button: button ?? undefined }, appOrigin).html
})
const previewWidth = ref<'desktop' | 'phone'>('desktop')

// ── Colours: the theme's own, or any other ──
const colourChoices = computed(() => [
    { value: 'primary', label: 'Main colour', hex: theme.value.primary },
    { value: 'accent', label: 'Accent', hex: theme.value.accent },
    { value: 'dark', label: 'Dark', hex: theme.value.dark }
].filter(c => c.hex))
const customColour = computed({
    get: () => (draft.emails.look.colour.startsWith('#') ? draft.emails.look.colour : emailColour(draft.emails.look, theme.value)),
    set: (v: string) => { draft.emails.look.colour = v }
})
const defaultFooter = computed(() => [brand.value.name, brand.value.phone, brand.value.address.replace(/\n+/g, ', ')].filter(Boolean).join('\n'))

function resetWords() {
    if (!current.value) return
    Object.assign(current.value, { ...DEFAULT_CUSTOMER_EMAILS[picked.value as CustomerEmailKey], on: current.value.on })
}

// ── Save and test ──
const state = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')
const error = ref('')
async function save() {
    state.value = 'saving'
    error.value = ''
    try {
        await $fetch(`/api/sites/${siteId}`, { method: 'PATCH', body: draft })
        await refreshSite()
        savedJson.value = JSON.stringify(draft)
        state.value = 'saved'
    } catch (err) {
        error.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t save. Please try again.'
        state.value = 'error'
    }
}
const testState = ref<'idle' | 'sending' | 'sent' | 'error'>('idle')
const testMessage = ref('')
async function sendTest() {
    testState.value = 'sending'
    try {
        const r = await $fetch<{ to: string }>(`/api/sites/${siteId}/emails/test`, { method: 'POST', body: { key: previewKey.value, emails: draft.emails } })
        testMessage.value = `Sent to ${r.to}. It can take a minute to arrive.`
        testState.value = 'sent'
    } catch (err) {
        testMessage.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t send the test. Please try again.'
        testState.value = 'error'
    }
}
watch(picked, () => { testState.value = 'idle'; state.value = state.value === 'saved' ? 'idle' : state.value })
const eventsHidden = computed(() => (me.value?.sites.find(s => s.id === siteId)?.hiddenSections ?? []).includes('events'))
onBeforeRouteLeave(() => (!dirty.value || window.confirm('You have changes that aren’t saved. Leave without saving?')))
</script>

<template>
    <div class="page">
        <div class="head">
            <div>
                <h1>Emails</h1>
                <p class="muted">The emails Slate sends for your site: the one telling you about a new form reply, and the ones your customers get. Change their words, and how they look in your colours.</p>
            </div>
            <div v-if="isAdmin" class="row phone-save" :class="{ dirty }">
                <span v-if="state === 'saved' && !dirty" class="muted" role="status">Saved.</span>
                <span v-else-if="dirty" class="muted">Changes not saved</span>
                <button class="btn btn-dark" type="button" :disabled="state === 'saving' || !dirty" @click="save">{{ state === 'saving' ? 'Saving…' : 'Save' }}</button>
            </div>
        </div>
        <p v-if="state === 'error'" class="error-box" role="alert">{{ error }}</p>
        <p v-if="!isAdmin" class="muted">Only owners and admins can change these.</p>

        <div class="three">
            <nav class="panel list" aria-label="Emails">
                <span class="grp">How they look</span>
                <button type="button" :class="{ on: picked === 'look' }" :aria-pressed="picked === 'look'" @click="picked = 'look'">
                    <b>Colours and layout</b><span class="muted">For every email to your customers</span>
                </button>
                <span class="grp">To your customers</span>
                <button v-for="e in listedEmails" :key="e.key" type="button" :class="{ on: picked === e.key }" :aria-pressed="picked === e.key" @click="picked = e.key">
                    <b>{{ e.name }}</b>
                    <span class="muted">{{ e.key === 'accountSignIn' ? 'Always on' : draft.emails.emails[e.key].on ? 'On' : 'Off' }}</span>
                </button>
                <span class="grp">To you</span>
                <button type="button" :class="{ on: picked === 'formReply' }" :aria-pressed="picked === 'formReply'" @click="picked = 'formReply'">
                    <b>New form reply</b><span class="muted">Every time someone sends a form</span>
                </button>
                <button v-if="accountsOn" type="button" :class="{ on: picked === 'customerCancelled' }" :aria-pressed="picked === 'customerCancelled'" @click="picked = 'customerCancelled'">
                    <b>A customer cancelled</b><span class="muted">When someone cancels from their account</span>
                </button>
            </nav>

            <section class="panel box" aria-labelledby="ed-h">
                <!-- Look -->
                <template v-if="picked === 'look'">
                    <h2 id="ed-h">Colours and layout</h2>
                    <p class="muted">Used by every email to your customers. The preview shows the request received email.</p>
                    <fieldset class="group" :disabled="!isAdmin">
                        <legend>Layout</legend>
                        <div class="layouts">
                            <label v-for="l in EMAIL_LAYOUTS" :key="l.value" class="layout" :class="{ on: draft.emails.look.layout === l.value }">
                                <input v-model="draft.emails.look.layout" type="radio" name="layout" :value="l.value">
                                <span class="thumb" :class="`t-${l.value}`" aria-hidden="true"><i /><i /><i /></span>
                                <b>{{ l.label }}</b>
                                <span class="muted">{{ l.desc }}</span>
                            </label>
                        </div>
                    </fieldset>
                    <fieldset class="group" :disabled="!isAdmin">
                        <legend>Colour</legend>
                        <span class="help">For the button{{ draft.emails.look.layout === 'banner' ? ', the banner' : ', the top edge' }}{{ draft.emails.look.page === 'tint' ? ' and the page behind' : '' }}.</span>
                        <div class="swatches">
                            <label v-for="c in colourChoices" :key="c.value" class="swatch" :class="{ on: draft.emails.look.colour === c.value }">
                                <input v-model="draft.emails.look.colour" type="radio" name="colour" :value="c.value">
                                <span class="dot" :style="{ background: c.hex }" aria-hidden="true" />{{ c.label }}
                            </label>
                            <label class="swatch" :class="{ on: draft.emails.look.colour.startsWith('#') }">
                                <input v-model="customColour" type="color" aria-label="Another colour">
                                Another colour
                            </label>
                        </div>
                        <span v-if="!colourChoices.length" class="help">Set your colours in Theme to choose them here.</span>
                    </fieldset>
                    <fieldset v-if="draft.emails.look.layout !== 'plain'" class="group" :disabled="!isAdmin">
                        <legend>Page behind the email</legend>
                        <div class="seg">
                            <label :class="{ on: draft.emails.look.page === 'grey' }"><input v-model="draft.emails.look.page" type="radio" value="grey"> Light grey</label>
                            <label :class="{ on: draft.emails.look.page === 'tint' }"><input v-model="draft.emails.look.page" type="radio" value="tint"> A wash of the colour</label>
                            <label :class="{ on: draft.emails.look.page === 'white' }"><input v-model="draft.emails.look.page" type="radio" value="white"> White</label>
                        </div>
                    </fieldset>
                    <fieldset class="group" :disabled="!isAdmin">
                        <legend>Button</legend>
                        <div class="seg">
                            <label :class="{ on: draft.emails.look.buttonStyle === 'filled' }"><input v-model="draft.emails.look.buttonStyle" type="radio" value="filled"> Filled</label>
                            <label :class="{ on: draft.emails.look.buttonStyle === 'outline' }"><input v-model="draft.emails.look.buttonStyle" type="radio" value="outline"> Outline</label>
                        </div>
                    </fieldset>
                    <fieldset class="group" :disabled="!isAdmin">
                        <legend>Top and bottom</legend>
                        <label class="check"><input v-model="draft.emails.look.logo" type="checkbox"> Show your logo at the top{{ brand.logo ? '' : ' (add one in Theme; until then it shows your name)' }}</label>
                        <div class="field">
                            <label for="em-footer">Under the email</label>
                            <textarea id="em-footer" v-model="draft.emails.look.footer" class="inp" rows="3" :maxlength="EMAIL_FOOTER_MAX" :placeholder="defaultFooter" />
                            <span class="help">Leave empty to show your name, phone and address from Settings › Business details.</span>
                        </div>
                    </fieldset>
                </template>

                <!-- A customer email -->
                <template v-else-if="current && currentInfo">
                    <div class="row-between">
                        <h2 id="ed-h">{{ currentInfo.name }}</h2>
                        <span v-if="picked === 'accountSignIn'" class="muted">Always on</span>
                        <label v-else class="switch">
                            <input v-model="current.on" type="checkbox" role="switch" :disabled="!isAdmin" :aria-label="`Send ${currentInfo.name}`">
                            <span class="track" aria-hidden="true" />{{ current.on ? 'On' : 'Off' }}
                        </label>
                    </div>
                    <p class="muted">{{ currentInfo.when }} It comes from {{ site?.name }}, and replies go to {{ draft.replyEmail || 'the site owner’s email' }}.</p>
                    <p v-if="picked === 'accountSignIn'" class="note">It always goes, as it’s how customers sign in. Its button takes them straight in.</p>
                    <p v-if="eventsHidden && picked !== 'accountSignIn'" class="note">Events is turned off in Settings, so this won’t be sent until it’s back on.</p>
                    <fieldset class="group" :disabled="!isAdmin">
                        <legend>Words</legend>
                        <div class="field"><label for="em-subject">Subject</label><input id="em-subject" v-model="current.subject" class="inp" :maxlength="EMAIL_SUBJECT_MAX"></div>
                        <div class="field"><label for="em-heading">Heading</label><input id="em-heading" v-model="current.heading" class="inp" :maxlength="EMAIL_HEADING_MAX"><span class="help">Leave empty for no heading.</span></div>
                        <div class="field">
                            <label for="em-message">Message</label>
                            <textarea id="em-message" v-model="current.message" class="inp" rows="6" :maxlength="EMAIL_MESSAGE_MAX" />
                            <span class="help">Leave a blank line between paragraphs. Write <b>{first}</b> for their first name, <b>{name}</b> for their full name, <b>{event}</b>, <b>{date}</b>, <b>{places}</b> (like “2 places”) and <b>{site}</b> for your site’s name.</span>
                        </div>
                        <label class="check"><input v-model="current.details" type="checkbox"> Show the event, date and places in a small table</label>
                        <div class="pair">
                            <div class="field"><label for="em-btn">Button text</label><input id="em-btn" v-model="current.buttonLabel" class="inp" maxlength="60"><span class="help">Leave empty for no button.</span></div>
                            <div class="field">
                                <label for="em-to">Button goes to</label>
                                <select id="em-to" v-model="current.buttonTo" class="inp" :disabled="current.buttonTo === 'signin'">
                                    <option v-if="current.buttonTo === 'signin'" value="signin">Signing them in</option>
                                    <option value="event">The event’s page</option>
                                    <option value="events">All your events</option>
                                    <option v-if="accountsOn" value="account">Their account</option>
                                </select>
                            </div>
                        </div>
                        <button v-if="isAdmin" class="btn btn-plain btn-sm self-start" type="button" @click="resetWords">Go back to Slate’s words</button>
                    </fieldset>
                </template>

                <!-- To you: a customer cancelled (fixed words, so just what it is) -->
                <template v-else-if="picked === 'customerCancelled'">
                    <h2 id="ed-h">A customer cancelled</h2>
                    <p class="muted">Sent to {{ draft.replyEmail || 'the site owner’s email' }} when a customer cancels a booking from their account, with who, the event, the date and the places given back. Its button opens the customer in Customers.</p>
                    <p class="note">The words are set by Slate. The places go back on sale straight away.</p>
                </template>

                <!-- To you: the form reply email (was in Settings) -->
                <template v-else>
                    <h2 id="ed-h">New form reply</h2>
                    <p class="muted">Sent to you each time someone sends one of your forms, with their answers. Reply goes to the person who filled it in.</p>
                    <fieldset class="group" :disabled="!isAdmin">
                        <legend>Who gets it</legend>
                        <div class="field">
                            <label for="em-reply">Send to</label>
                            <input id="em-reply" v-model="draft.replyEmail" class="inp" type="email" placeholder="hello@yourbusiness.co.uk">
                            <span class="help">Leave empty to use the site owner’s email. Your customers’ replies to their emails come here too.</span>
                        </div>
                    </fieldset>
                    <fieldset class="group" :disabled="!isAdmin">
                        <legend>Words</legend>
                        <span class="lb">Shows as from</span>
                        <label class="check"><input v-model="draft.formEmail.from" type="radio" value="person"> The person who filled it in</label>
                        <label class="check"><input v-model="draft.formEmail.from" type="radio" value="site"> {{ site?.name || 'Your site' }} via Slate</label>
                        <div class="field"><label for="fe-subject">Subject</label><input id="fe-subject" v-model="draft.formEmail.subject" class="inp" :maxlength="FORM_EMAIL_SUBJECT_MAX" :placeholder="DEFAULT_FORM_EMAIL.subject"></div>
                        <div class="field">
                            <label for="fe-message">Message</label>
                            <textarea id="fe-message" v-model="draft.formEmail.message" class="inp" rows="4" :maxlength="FORM_EMAIL_MESSAGE_MAX" placeholder="Someone sent your {form} form on {page}." />
                            <span class="help">Shown above their answers. Leave empty for the standard line. Write <b>{name}</b> for their name, <b>{form}</b> for the form’s name and <b>{page}</b> for the page they sent it from.</span>
                        </div>
                        <label class="check"><input v-model="draft.formEmail.button" type="checkbox"> Include an “Open in Slate” button</label>
                        <span class="help">Turn this off if you only use email for replies. The button still shows when someone’s files are too big to attach.</span>
                    </fieldset>
                    <fieldset class="group" :disabled="!isAdmin">
                        <legend>Look</legend>
                        <div class="seg">
                            <label :class="{ on: draft.formEmail.look === 'slate' }"><input v-model="draft.formEmail.look" type="radio" value="slate"> Slate’s look</label>
                            <label :class="{ on: draft.formEmail.look === 'site' }"><input v-model="draft.formEmail.look" type="radio" value="site"> Your colours and layout</label>
                        </div>
                        <span class="help">Your colours and layout are the ones your customers’ emails use. <button class="btn-link" type="button" @click="picked = 'look'">Change them</button></span>
                    </fieldset>
                </template>
            </section>

            <section v-if="picked !== 'customerCancelled'" class="panel box preview" aria-label="Preview">
                <div class="row-between">
                    <h2>Preview</h2>
                    <div class="seg small">
                        <label :class="{ on: previewWidth === 'desktop' }"><input v-model="previewWidth" type="radio" value="desktop"> Computer</label>
                        <label :class="{ on: previewWidth === 'phone' }"><input v-model="previewWidth" type="radio" value="phone"> Phone</label>
                    </div>
                </div>
                <div class="inbox">
                    <b>{{ picked === 'formReply' ? formPreview.fromName : site?.name }}</b>
                    <span>{{ picked === 'formReply' ? formPreview.subject : preview.subject }}</span>
                </div>
                <div class="frame-wrap" :class="previewWidth">
                    <iframe :srcdoc="picked === 'formReply' ? formPreviewHtml : preview.html" title="Email preview" sandbox="" />
                </div>
                <template v-if="picked !== 'formReply'">
                    <p class="muted">With made-up details: someone asking for 2 places at an event.</p>
                    <div v-if="isAdmin" class="row">
                        <button class="btn btn-ghost btn-sm" type="button" :disabled="testState === 'sending'" @click="sendTest">{{ testState === 'sending' ? 'Sending…' : 'Send me a test' }}</button>
                        <span v-if="testState === 'sent' || testState === 'error'" class="muted" :class="{ err: testState === 'error' }" role="status">{{ testMessage }}</span>
                    </div>
                </template>
                <p v-else class="muted">With made-up answers from a contact form. The real one shows each question and answer.</p>
            </section>
        </div>
    </div>
</template>

<style scoped>
.page { display: flex; flex-direction: column; gap: 24px; }
.head { align-items: flex-end; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; }
.head p { margin: 6px 0 0; max-width: 64ch; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
h2 { font-size: 18px; margin: 0; }
.row { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; }
.row-between { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; }
.three { align-items: start; display: grid; gap: 24px; grid-template-columns: 240px minmax(0, 1fr) minmax(0, 1.1fr); }
.list { display: flex; flex-direction: column; padding: 8px; }
.list .grp { color: var(--text-muted); font-size: 12px; font-weight: 700; letter-spacing: .06em; padding: 12px 10px 4px; text-transform: uppercase; }
.list button { background: none; border: 0; border-radius: var(--radius); color: var(--quarry); cursor: pointer; display: flex; flex-direction: column; font: inherit; gap: 2px; padding: 10px; text-align: left; }
.list button.on { background: var(--mist); }
.list button b { font-size: 15px; }
.box { display: flex; flex-direction: column; gap: 14px; padding: 20px; }
.box > p { margin: 0; }
.group { border: 0; border-top: 1px solid var(--line-soft); display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 14px 0 0; }
.group legend { font-size: 15px; font-weight: 700; padding: 0; }
.help { color: var(--text-muted); font-size: 14px; }
.lb { font-size: 14px; font-weight: 600; }
.inp { font-size: 15px; height: 42px; }
textarea.inp { height: auto; line-height: 1.5; padding: 10px 12px; }
.pair { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.check { align-items: center; display: flex; font-size: 14px; gap: 8px; }
.self-start { align-self: flex-start; }
.note { background: #fbf3e2; border-radius: var(--radius); font-size: 14px; padding: 10px 12px; }
.layouts { display: grid; gap: 10px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.layout { border: 1.5px solid var(--line); border-radius: var(--radius); cursor: pointer; display: flex; flex-direction: column; gap: 4px; padding: 10px; position: relative; }
.layout.on { border-color: var(--quarry); box-shadow: 0 0 0 2px var(--quarry); }
.layout input, .swatch input[type=radio] { height: 1px; opacity: 0; position: absolute; width: 1px; }
.layout:has(input:focus-visible), .swatch:has(input:focus-visible) { outline: 3px solid var(--lichen); outline-offset: 2px; }
.thumb { background: #f1f2f5; border-radius: 6px; display: flex; flex-direction: column; gap: 4px; height: 64px; margin-bottom: 4px; padding: 8px 14px; }
.thumb i { background: #fff; border-radius: 3px; display: block; }
.thumb i:nth-child(1) { height: 6px; width: 30%; background: #c9ced8; }
.thumb i:nth-child(2) { border-top: 3px solid var(--quarry); flex: 1; }
.thumb i:nth-child(3) { height: 4px; width: 50%; background: #d8dce3; }
.t-banner i:nth-child(1) { background: var(--quarry); height: 18px; width: 100%; border-radius: 3px 3px 0 0; }
.t-banner i:nth-child(2) { border-top: 0; margin-top: -4px; border-radius: 0 0 3px 3px; }
.t-centred { align-items: center; }
.t-centred i:nth-child(2) { width: 100%; }
.t-plain { background: #fff; box-shadow: inset 0 0 0 1px var(--line); }
.t-plain i:nth-child(2) { border-top-width: 2px; }
.swatches { display: flex; flex-wrap: wrap; gap: 8px; }
.swatch { align-items: center; border: 1.5px solid var(--line); border-radius: 999px; cursor: pointer; display: inline-flex; font-size: 14px; font-weight: 600; gap: 8px; padding: 6px 12px 6px 8px; position: relative; }
.swatch.on { border-color: var(--quarry); box-shadow: 0 0 0 1px var(--quarry); }
.swatch input[type=color] { border: 0; height: 22px; padding: 0; width: 22px; background: none; cursor: pointer; }
.dot { border-radius: 50%; box-shadow: inset 0 0 0 1px rgb(0 0 0 / .12); height: 20px; width: 20px; }
.seg { display: inline-flex; flex-wrap: wrap; gap: 6px; }
.seg label { align-items: center; border: 1px solid var(--line); border-radius: 999px; cursor: pointer; display: inline-flex; font-size: 14px; font-weight: 600; gap: 6px; padding: 7px 13px; }
.seg label.on { background: var(--quarry); border-color: var(--quarry); color: var(--white); }
.seg input { height: 1px; opacity: 0; position: absolute; width: 1px; }
.seg.small label { font-size: 13px; padding: 5px 11px; }
.switch { align-items: center; cursor: pointer; display: inline-flex; font-size: 14px; font-weight: 600; gap: 8px; position: relative; }
.switch input { height: 1px; opacity: 0; position: absolute; width: 1px; }
.track { background: #cfd4dc; border-radius: 999px; display: inline-block; height: 22px; position: relative; transition: background .15s; width: 40px; }
.track::after { background: #fff; border-radius: 50%; box-shadow: 0 1px 2px rgb(0 0 0 / .2); content: ''; height: 18px; left: 2px; position: absolute; top: 2px; transition: transform .15s; width: 18px; }
.switch input:checked + .track { background: var(--ok); }
.switch input:checked + .track::after { transform: translateX(18px); }
.switch input:focus-visible + .track { outline: 3px solid var(--lichen); outline-offset: 2px; }
.preview { position: sticky; top: 16px; }
.inbox { background: var(--mist); border-radius: var(--radius); display: flex; flex-direction: column; font-size: 14px; gap: 2px; padding: 10px 12px; }
.frame-wrap { background: #e9ebef; border-radius: var(--radius); display: flex; justify-content: center; overflow: hidden; }
.frame-wrap iframe { background: #fff; border: 0; height: 620px; width: 100%; }
.frame-wrap.phone iframe { width: 375px; max-width: 100%; }
.err { color: var(--danger); }
.btn-link { background: none; border: 0; color: var(--quarry); cursor: pointer; font: inherit; font-weight: 600; padding: 0; text-decoration: underline; text-underline-offset: 3px; }
@media (max-width: 1280px) { .three { grid-template-columns: 220px minmax(0, 1fr); } .preview { grid-column: 1 / -1; position: static; } }
@media (max-width: 800px) { .three { grid-template-columns: minmax(0, 1fr); } .pair, .layouts { grid-template-columns: minmax(0, 1fr); } }
</style>
