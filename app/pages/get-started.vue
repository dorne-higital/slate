<script setup lang="ts">
// Apply for a Slate site: four short steps. Dan reads every one, builds the site with them and sends their login.
definePageMeta({ layout: 'marketing', middleware: 'marketing' })
const page = useMarketingSeo('/get-started')

const STEPS = ['You', 'Your business', 'Your site', 'Look and feel', 'Check and send']
const LAST = STEPS.length
const KINDS = [
    ...SECTORS.map(s => ({ value: s.slug, label: s.eyebrow.replace(/^For /, '').replace(/^./, c => c.toUpperCase()) })),
    { value: 'other', label: 'Something else' }
]
const PLAN_CHOICES = [...PLANS.map(p => ({ value: p.key, label: `${p.name}, ${formatPence(p.monthly)} a month` })), { value: 'unsure', label: 'Not sure yet' }]

const blank = (): Application => ({
    name: '', email: '', phone: '', business: '', sector: '', town: '', website: '', about: '',
    pages: ['Home', 'About', 'Services', 'Contact'], domain: '', domainName: '', plan: 'unsure', extra: '',
    palette: 'unsure', colours: '', logo: ''
})
const form = reactive<Application>(blank())
const step = ref(1)
const error = ref('')
const busy = ref(false)
const sent = ref(false)
const honeypot = ref('')
const turnstileToken = ref('')
const turnstile = ref<{ reset: () => void, token: () => Promise<string> } | null>(null)
const top = ref<HTMLElement | null>(null)

// A draft is kept in this browser, so a half-finished form survives a closed tab
const DRAFT = 'slate-apply'
onMounted(() => {
    try {
        const saved = JSON.parse(localStorage.getItem(DRAFT) ?? 'null')
        if (saved && typeof saved === 'object') Object.assign(form, blank(), saved)
    } catch {
        // No draft
    }
})
watch(form, () => {
    try {
        localStorage.setItem(DRAFT, JSON.stringify(form))
    } catch {
        // Storage blocked
    }
}, { deep: true })

function go(to: number) {
    error.value = ''
    step.value = to
    nextTick(() => {
        top.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        top.value?.querySelector<HTMLElement>('input, textarea, select, button.chip')?.focus({ preventScroll: true })
    })
}
function next() {
    const problem = checkApplicationStep(step.value, form)
    if (problem) {
        error.value = problem
        return
    }
    go(step.value + 1)
}
function togglePage(p: string) {
    form.pages = form.pages.includes(p) ? form.pages.filter(x => x !== p) : [...form.pages, p]
}

async function send() {
    busy.value = true
    error.value = ''
    try {
        await $fetch('/api/public/apply', {
            method: 'POST',
            body: { ...form, company_url: honeypot.value, source: savedVisitSource(), turnstile: await turnstile.value?.token() ?? turnstileToken.value }
        })
        sent.value = true
        try {
            localStorage.removeItem(DRAFT)
        } catch {
            // Storage blocked
        }
        nextTick(() => top.value?.scrollIntoView({ block: 'start' }))
    } catch (err) {
        const data = (err as { data?: { statusMessage?: string, data?: { step?: number } } }).data
        error.value = data?.statusMessage ?? 'Something went wrong sending your details. Please try again.'
        if (data?.data?.step && data.data.step < LAST) step.value = data.data.step
        turnstile.value?.reset()
    } finally {
        busy.value = false
    }
}

// Each look's own colours and fonts, for its little preview
function lookStyle(t: SiteTheme) {
    const font = (name?: string) => SITE_FONTS.find(f => f.name === name)?.stack ?? 'inherit'
    return {
        '--l-primary': t.primary ?? DEFAULT_THEME.primary,
        '--l-dark': t.dark ?? DEFAULT_THEME.dark,
        '--l-soft': t.soft ?? DEFAULT_THEME.soft,
        '--l-text': t.text ?? DEFAULT_THEME.text,
        '--l-bg': t.background ?? DEFAULT_THEME.background,
        '--l-accent': t.accent ?? DEFAULT_THEME.accent,
        '--l-head': font(t.headingFont ?? DEFAULT_THEME.headingFont),
        '--l-body': font(t.bodyFont ?? DEFAULT_THEME.bodyFont),
        '--l-radius': t.corners === 'square' ? '0' : t.corners === 'round' ? '999px' : '6px'
    }
}
const lookFonts = [...new Set(THEME_PRESETS.flatMap(p => [p.theme.headingFont, p.theme.bodyFont]).filter(Boolean))]
    .map(n => SITE_FONTS.find(f => f.name === n)?.css).filter(Boolean)
useHead({ link: [{ rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?${lookFonts.map(c => `family=${c}`).join('&')}&display=swap` }] })

const kindLabel = computed(() => KINDS.find(k => k.value === form.sector)?.label ?? '')
const planLabel = computed(() => PLAN_CHOICES.find(p => p.value === form.plan)?.label ?? '')
</script>

<template>
    <div>
        <section class="top">
            <div class="mk-wrap">
                <p class="eyebrow">Get started</p>
                <h1>{{ page.h1 }}</h1>
                <p class="lead">Tell us about your business in a few short steps. We read every one, then build your site with you and send your login.</p>
            </div>
        </section>

        <div class="mk-wrap body">
            <div ref="top" class="main">
                <div v-if="sent" class="thanks" role="status">
                    <span class="tick" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
                    <h2>Thanks, {{ form.name.split(' ')[0] }}. We’ve got your details.</h2>
                    <p>We’ll be in touch within one working day, by email{{ form.phone ? ' or phone' : '' }}, to talk about your site. Nothing to pay until you’ve seen it and chosen a plan.</p>
                    <p class="muted">Questions in the meantime? Email <b>hello@slatecms.co.uk</b>.</p>
                    <NuxtLink class="btn btn-ghost" to="/">Back to the home page</NuxtLink>
                </div>

                <template v-else>
                    <ol class="stepper" aria-label="Steps" :style="{ '--done': `${(step - 1) / (STEPS.length - 1) * 100}%` }">
                        <li v-for="(s, i) in STEPS" :key="s" :class="{ on: step === i + 1, done: step > i + 1 }" :aria-current="step === i + 1 ? 'step' : undefined">
                            <span class="dot" aria-hidden="true">
                                <svg v-if="step > i + 1" width="16" height="16" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
                                <i v-else />
                            </span>
                            <span class="label"><span class="visually-hidden">{{ step > i + 1 ? 'Done: ' : step === i + 1 ? 'Current: ' : '' }}</span>{{ s }}</span>
                        </li>
                    </ol>

                    <form class="card" novalidate @submit.prevent="step < LAST ? next() : send()">
                        <!-- Only bots fill this in -->
                        <label class="hp" aria-hidden="true">Company URL <input v-model="honeypot" type="text" tabindex="-1" autocomplete="off"></label>

                        <fieldset v-if="step === 1">
                            <legend>About you</legend>
                            <div class="field"><label for="ap-name">Your name</label><input id="ap-name" v-model="form.name" class="inp" type="text" autocomplete="name" maxlength="120"></div>
                            <div class="field"><label for="ap-email">Email</label><input id="ap-email" v-model="form.email" class="inp" type="email" autocomplete="email" maxlength="200"></div>
                            <div class="field"><label for="ap-phone">Phone <span class="opt">optional</span></label><input id="ap-phone" v-model="form.phone" class="inp" type="tel" autocomplete="tel" maxlength="40"><small>If you’d rather we called.</small></div>
                        </fieldset>

                        <fieldset v-if="step === 2">
                            <legend>Your business</legend>
                            <div class="field"><label for="ap-biz">Business name</label><input id="ap-biz" v-model="form.business" class="inp" type="text" autocomplete="organization" maxlength="160"></div>
                            <div class="field">
                                <label for="ap-kind">Kind of business</label>
                                <select id="ap-kind" v-model="form.sector" class="inp">
                                    <option value="" disabled>Choose one</option>
                                    <option v-for="k in KINDS" :key="k.value" :value="k.value">{{ k.label }}</option>
                                </select>
                            </div>
                            <div class="field"><label for="ap-town">Town or area you work in</label><input id="ap-town" v-model="form.town" class="inp" type="text" autocomplete="address-level2" maxlength="120" placeholder="e.g. Chester"></div>
                            <div class="field"><label for="ap-web">Current website <span class="opt">optional</span></label><input id="ap-web" v-model="form.website" class="inp" type="text" inputmode="url" maxlength="300" placeholder="e.g. yourbusiness.co.uk"></div>
                            <div class="field"><label for="ap-about">What do you do?</label><textarea id="ap-about" v-model="form.about" class="inp" rows="4" maxlength="2000" placeholder="A sentence or two, like “Boilers, bathrooms and emergency repairs across Chester.”" /></div>
                        </fieldset>

                        <fieldset v-if="step === 3">
                            <legend>Your site</legend>
                            <div class="field">
                                <span id="ap-pages-l" class="lbl">Which pages would you like?</span>
                                <div class="chips" role="group" aria-labelledby="ap-pages-l">
                                    <button v-for="p in APPLICATION_PAGES" :key="p" type="button" class="chip" :aria-pressed="form.pages.includes(p)" @click="togglePage(p)">{{ p }}</button>
                                </div>
                                <small>A starting point. We can add or change pages any time.</small>
                            </div>
                            <div class="field">
                                <span id="ap-dom-l" class="lbl">Do you have a domain, like yourbusiness.co.uk?</span>
                                <div class="radios" role="radiogroup" aria-labelledby="ap-dom-l">
                                    <label v-for="(label, value) in APPLICATION_DOMAIN_LABELS" :key="value" class="radio"><input v-model="form.domain" type="radio" name="ap-domain" :value="value"> {{ label }}</label>
                                </div>
                            </div>
                            <div v-if="form.domain === 'have' || form.domain === 'want'" class="field">
                                <label for="ap-dname">{{ form.domain === 'have' ? 'Which domain?' : 'Any name in mind?' }} <span v-if="form.domain === 'want'" class="opt">optional</span></label>
                                <input id="ap-dname" v-model="form.domainName" class="inp" type="text" maxlength="200" placeholder="yourbusiness.co.uk">
                            </div>
                            <div class="field">
                                <label for="ap-plan">Which plan are you thinking of?</label>
                                <select id="ap-plan" v-model="form.plan" class="inp">
                                    <option v-for="p in PLAN_CHOICES" :key="p.value" :value="p.value">{{ p.label }}</option>
                                </select>
                                <small>Compare them on <NuxtLink to="/pricing" target="_blank">Pricing</NuxtLink>. You can change your mind later.</small>
                            </div>
                            <div class="field"><label for="ap-extra">Anything else we should know? <span class="opt">optional</span></label><textarea id="ap-extra" v-model="form.extra" class="inp" rows="3" maxlength="2000" placeholder="Sites you like, a date you need it by, photos or a logo you already have…" /></div>
                        </fieldset>

                        <fieldset v-if="step === 4">
                            <legend>Look and feel</legend>
                            <div class="field">
                                <span id="ap-look-l" class="lbl">Which look do you like best?</span>
                                <div class="looks" role="radiogroup" aria-labelledby="ap-look-l">
                                    <label v-for="p in THEME_PRESETS" :key="p.name" class="look" :class="{ on: form.palette === p.name }">
                                        <input v-model="form.palette" type="radio" name="ap-look" :value="p.name" class="visually-hidden">
                                        <span class="mini" :style="lookStyle(p.theme)" aria-hidden="true">
                                            <span class="mini-bar" />
                                            <span class="mini-h">{{ form.business || 'Your business' }}</span>
                                            <span class="mini-p">Friendly, local and here to help.</span>
                                            <span class="mini-row"><span class="mini-btn">Get a quote</span><span class="mini-sw" /><span class="mini-sw soft" /></span>
                                        </span>
                                        <span class="look-name">{{ p.name }}<small>{{ p.theme.headingFont ?? 'Schibsted Grotesk' }}</small></span>
                                    </label>
                                    <label class="look unsure" :class="{ on: form.palette === 'unsure' }">
                                        <input v-model="form.palette" type="radio" name="ap-look" value="unsure" class="visually-hidden">
                                        <span class="mini q" aria-hidden="true">?</span>
                                        <span class="look-name">Not sure yet<small>We’ll suggest one</small></span>
                                    </label>
                                </div>
                                <small>Just a starting point. Colours and fonts can be changed any time.</small>
                            </div>
                            <div class="field"><label for="ap-colours">Any colours you’d like? <span class="opt">optional</span></label><input id="ap-colours" v-model="form.colours" class="inp" type="text" maxlength="300" placeholder="e.g. navy and orange, like the van"></div>
                            <div class="field">
                                <span id="ap-logo-l" class="lbl">Do you have a logo? <span class="opt">optional</span></span>
                                <div class="radios" role="radiogroup" aria-labelledby="ap-logo-l">
                                    <label class="radio"><input v-model="form.logo" type="radio" name="ap-logo" value="yes"> Yes, I’ll send it over</label>
                                    <label class="radio"><input v-model="form.logo" type="radio" name="ap-logo" value="no"> Not yet</label>
                                </div>
                            </div>
                        </fieldset>

                        <fieldset v-if="step === 5">
                            <legend>Check and send</legend>
                            <dl class="summary">
                                <div><dt>You <button type="button" class="change" @click="go(1)">Change</button></dt><dd>{{ form.name }}<br>{{ form.email }}<template v-if="form.phone"><br>{{ form.phone }}</template></dd></div>
                                <div><dt>Your business <button type="button" class="change" @click="go(2)">Change</button></dt><dd><b>{{ form.business }}</b>, {{ form.town }}<br>{{ kindLabel }}<template v-if="form.website"><br>{{ form.website }}</template><br><span class="quote">{{ form.about }}</span></dd></div>
                                <div><dt>Look and feel <button type="button" class="change" @click="go(4)">Change</button></dt><dd>{{ form.palette === 'unsure' ? 'Not sure yet' : form.palette }}<template v-if="form.colours"><br>Colours: {{ form.colours }}</template><template v-if="form.logo"><br>Logo: {{ form.logo === 'yes' ? 'yes, sending it over' : 'not yet' }}</template></dd></div>
                                <div><dt>Your site <button type="button" class="change" @click="go(3)">Change</button></dt><dd>{{ form.pages.join(', ') }}<br>Domain: {{ APPLICATION_DOMAIN_LABELS[form.domain] }}<template v-if="form.domainName"> ({{ form.domainName }})</template><br>Plan: {{ planLabel }}<template v-if="form.extra"><br><span class="quote">{{ form.extra }}</span></template></dd></div>
                            </dl>
                            <p class="small muted">We’ll use your details to talk to you about your site, as our <NuxtLink to="/privacy" target="_blank">privacy notice</NuxtLink> explains. No spam, and we never share them.</p>
                            <TurnstileWidget ref="turnstile" @token="turnstileToken = $event" />
                        </fieldset>

                        <p v-if="error" class="error-box" role="alert">{{ error }}</p>

                        <div class="nav">
                            <button v-if="step > 1" type="button" class="btn btn-plain" @click="go(step - 1)">Back</button>
                            <span class="grow" />
                            <button type="submit" class="btn btn-dark btn-lg" :disabled="busy">{{ step < LAST ? 'Next' : busy ? 'Sending…' : 'Send my details' }}</button>
                        </div>
                    </form>
                </template>
            </div>

            <aside class="how">
                <h2>What happens next</h2>
                <ol>
                    <li><b>We read your details</b><span>and reply within one working day.</span></li>
                    <li><b>We build your site with you</b><span>using your words and photos, on your chosen layout.</span></li>
                    <li><b>You get your login</b><span>to see it, change anything, and publish when you’re happy.</span></li>
                    <li><b>{{ TRIAL_DAYS }} days free</b><span>then choose a plan from {{ formatPence(PLANS[0]!.monthly) }} a month. No card until then.</span></li>
                </ol>
                <p class="small muted">Already have a login? <NuxtLink to="/login">Log in</NuxtLink></p>
            </aside>
        </div>
    </div>
</template>

<style scoped>
.top { background: var(--quarry); color: var(--white); padding: 56px 0 60px; }
.eyebrow { color: var(--lichen); font-size: 15px; font-weight: 700; letter-spacing: .04em; margin: 0 0 12px; text-transform: uppercase; }
h1 { font-size: clamp(36px, 5vw, 56px); font-weight: 900; letter-spacing: -.04em; line-height: 1; margin: 0 0 16px; text-wrap: balance; }
.lead { color: #d4d8df; font-size: 19px; line-height: 1.5; margin: 0; max-width: 60ch; }
.body { align-items: flex-start; display: grid; gap: 40px; grid-template-columns: minmax(0, 1fr) 320px; padding-bottom: 88px; padding-top: 40px; }
.main { display: flex; flex-direction: column; gap: 20px; min-width: 0; scroll-margin-top: 90px; }
.stepper { display: flex; justify-content: space-between; list-style: none; margin: 0 0 4px; padding: 0; position: relative; }
/* The track behind the dots, from the first dot's centre to the last; the filled part grows with each step */
.stepper::before, .stepper::after { content: ""; height: 3px; left: 18px; position: absolute; top: 17px; border-radius: 3px; }
.stepper::before { background: var(--line); right: 18px; }
.stepper::after { background: var(--heather); transition: width .35s ease; width: calc((100% - 36px) * var(--done) / 100%); }
.stepper li { align-items: center; display: flex; flex: 0 0 auto; flex-direction: column; gap: 10px; position: relative; width: 36px; z-index: 1; }
.stepper li:first-child { align-items: flex-start; }
.stepper li:last-child { align-items: flex-end; }
.dot { align-items: center; background: var(--white); border-radius: 50%; box-shadow: inset 0 0 0 2px var(--line); color: var(--white); display: flex; height: 36px; justify-content: center; transition: background .2s, box-shadow .2s; width: 36px; }
.dot i { background: var(--line); border-radius: 50%; height: 10px; width: 10px; }
.stepper .done .dot { background: var(--heather); box-shadow: none; }
.on .dot { box-shadow: inset 0 0 0 2.5px var(--heather), 0 0 0 6px color-mix(in srgb, var(--heather) 16%, transparent); }
.on .dot i { background: var(--heather); height: 12px; width: 12px; }
.label { color: var(--text-muted); font-size: 15px; font-weight: 500; white-space: nowrap; }
.stepper li:not(:first-child):not(:last-child) .label { left: 50%; position: absolute; top: 46px; transform: translateX(-50%); }
.stepper li:first-child .label, .stepper li:last-child .label { margin-top: 0; }
.stepper .done .label { color: var(--text-body); }
.on .label { color: var(--quarry); font-weight: 700; }
.card { background: var(--white); border-radius: 14px; box-shadow: 0 0 0 1px var(--line), 0 18px 40px -24px rgb(46 52 69 / 30%); display: flex; flex-direction: column; gap: 20px; padding: 28px 30px; }
fieldset { border: 0; display: flex; flex-direction: column; gap: 18px; margin: 0; min-width: 0; padding: 0; }
legend { font-size: 24px; font-weight: 800; letter-spacing: -.02em; margin-bottom: 14px; padding: 0; }
.field { display: flex; flex-direction: column; gap: 6px; }
.field label, .lbl { font-size: 15px; font-weight: 600; }
.field small { color: var(--text-muted); font-size: 13.5px; }
.field small a { color: var(--heather); }
.opt { color: var(--text-muted); font-size: 13px; font-weight: 500; }
textarea.inp { min-height: 96px; padding-top: 10px; resize: vertical; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { background: var(--white); border: 0; border-radius: 999px; box-shadow: inset 0 0 0 1px var(--line); color: var(--text-body); cursor: pointer; font: inherit; font-size: 14.5px; font-weight: 600; padding: 8px 14px; }
.chip[aria-pressed="true"] { background: var(--quarry); box-shadow: none; color: var(--white); }
.chip:focus-visible { outline: 3px solid var(--lichen); outline-offset: 2px; }
.radios { display: flex; flex-direction: column; gap: 8px; }
.radio { align-items: center; display: flex; font-size: 15.5px; gap: 10px; }
.radio input { accent-color: var(--quarry); height: 18px; width: 18px; }
.summary { display: flex; flex-direction: column; gap: 14px; margin: 0; }
.summary > div { border-top: 1px solid var(--line-soft); padding-top: 12px; }
.summary dt { align-items: center; color: var(--text-muted); display: flex; font-size: 13px; font-weight: 700; justify-content: space-between; letter-spacing: .06em; text-transform: uppercase; }
.summary dd { line-height: 1.6; margin: 6px 0 0; overflow-wrap: anywhere; }
.quote { color: var(--text-muted); white-space: pre-line; }
.change { background: none; border: 0; color: var(--heather); cursor: pointer; font: inherit; font-size: 14px; font-weight: 600; letter-spacing: 0; text-transform: none; text-decoration: underline; }
.nav { align-items: center; display: flex; gap: 12px; }
.grow { flex: 1; }
.looks { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); }
.look { border-radius: 12px; box-shadow: 0 0 0 1px var(--line); cursor: pointer; display: flex; flex-direction: column; gap: 10px; padding: 10px; transition: box-shadow .15s; }
.look:hover { box-shadow: 0 0 0 1px var(--heather); }
.look.on { box-shadow: 0 0 0 2.5px var(--heather), 0 0 0 6px color-mix(in srgb, var(--heather) 14%, transparent); }
.look:has(input:focus-visible) { outline: 3px solid var(--lichen); outline-offset: 3px; }
.mini { background: var(--l-bg); border-radius: 8px; box-shadow: inset 0 0 0 1px rgb(0 0 0 / 6%); display: flex; flex-direction: column; gap: 6px; min-height: 124px; overflow: hidden; padding: 0 12px 12px; }
.mini-bar { background: var(--l-dark); height: 10px; margin: 0 -12px 4px; }
.mini-h { color: var(--l-dark); font-family: var(--l-head); font-size: 17px; font-weight: 700; letter-spacing: -.01em; line-height: 1.15; overflow-wrap: anywhere; }
.mini-p { color: var(--l-text); font-family: var(--l-body); font-size: 12px; }
.mini-row { align-items: center; display: flex; gap: 6px; margin-top: auto; }
.mini-btn { background: var(--l-primary); border-radius: var(--l-radius); color: #fff; font-family: var(--l-body); font-size: 11px; font-weight: 700; padding: 5px 10px; }
.mini-sw { background: var(--l-accent); border-radius: 50%; height: 14px; margin-left: auto; width: 14px; }
.mini-sw.soft { background: var(--l-soft); box-shadow: inset 0 0 0 1px rgb(0 0 0 / 10%); margin-left: 0; }
.mini.q { align-items: center; background: var(--mist); color: var(--heather); font-size: 40px; font-weight: 800; justify-content: center; }
.look-name { display: flex; flex-direction: column; font-size: 15px; font-weight: 700; }
.look-name small { color: var(--text-muted); font-size: 12.5px; font-weight: 500; }
.hp { height: 1px; left: -9999px; overflow: hidden; position: absolute; width: 1px; }
.small { font-size: 14px; margin: 0; }
.muted { color: var(--text-muted); }
.thanks { background: var(--white); border-radius: 14px; box-shadow: 0 0 0 1px var(--line); display: flex; flex-direction: column; gap: 14px; padding: 32px; }
.thanks h2 { font-size: 28px; letter-spacing: -.03em; margin: 0; }
.thanks p { font-size: 17px; margin: 0; }
.thanks .btn { align-self: flex-start; }
.tick { align-items: center; background: var(--lichen); border-radius: 50%; color: var(--quarry); display: flex; height: 52px; justify-content: center; width: 52px; }
.how { background: var(--mist); border-radius: 14px; display: flex; flex-direction: column; gap: 14px; padding: 24px; position: sticky; top: 96px; }
.how h2 { font-size: 19px; margin: 0; }
.how ol { counter-reset: n; display: flex; flex-direction: column; gap: 14px; list-style: none; margin: 0; padding: 0; }
.how li { counter-increment: n; display: flex; flex-direction: column; padding-left: 40px; position: relative; }
.how li::before { align-items: center; background: var(--quarry); border-radius: 50%; color: var(--lichen); content: counter(n); display: flex; font-size: 13px; font-weight: 800; height: 28px; justify-content: center; left: 0; position: absolute; top: 0; width: 28px; }
.how li span { color: var(--text-body); font-size: 14.5px; }
.how a { color: var(--heather); }
@media (max-width: 900px) {
    .body { grid-template-columns: 1fr; }
    .how { position: static; }
}
@media (max-width: 560px) {
    .card { padding: 22px 18px; }
    .label { font-size: 13px; }
    .stepper li:not(.on) .label { color: transparent; }
}
</style>
