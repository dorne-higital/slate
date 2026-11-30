<script setup lang="ts">
// Apply for a Slate site: four short steps. Dan reads every one, builds the site with them and sends their login.
definePageMeta({ layout: 'marketing', middleware: 'marketing' })
const page = useMarketingSeo('/get-started')

const STEPS = ['You', 'Your business', 'Your site', 'Look and feel', 'Check and send']
const LAST = STEPS.length
// Grouped kinds of business (shared/utils/businessTypes.ts); "Something else" asks for their own words
const PLAN_CHOICES = [...PLANS.map(p => ({ value: p.key, label: `${p.name}, ${formatPence(p.monthly)} a month` })), { value: 'unsure', label: 'Not sure yet' }]

const blank = (): Application => ({
    name: '', email: '', phone: '', business: '', sector: '', sectorOther: '', town: '', website: '', about: '',
    pages: ['Home', 'About', 'Services', 'Contact'], domain: '', domainName: '', plan: 'unsure', extra: '',
    palette: 'unsure', theme: {}, colours: '', logo: ''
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
        const answers = { ...form, company_url: honeypot.value, source: savedVisitSource(), turnstile: await turnstile.value?.token() ?? turnstileToken.value }
        let body: FormData | typeof answers = answers
        // With a logo the answers travel as "data" alongside the file
        if (logoFile.value) {
            body = new FormData()
            body.append('data', JSON.stringify(answers))
            body.append('logo', logoFile.value, logoFile.value.name)
        }
        await $fetch('/api/public/apply', { method: 'POST', body })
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

// ── Look and feel ──
// The look being previewed: Slate's defaults, then their starting palette and tweaks
const look = computed<SiteTheme>(() => ({ ...DEFAULT_THEME, ...form.theme }))
const fontStack = (name?: string) => SITE_FONTS.find(f => f.name === name)?.stack ?? 'inherit'
function lookStyle(t: SiteTheme) {
    return {
        '--l-primary': t.primary ?? DEFAULT_THEME.primary,
        '--l-dark': t.dark ?? DEFAULT_THEME.dark,
        '--l-soft': t.soft ?? DEFAULT_THEME.soft,
        '--l-text': t.text ?? DEFAULT_THEME.text,
        '--l-bg': t.background ?? DEFAULT_THEME.background,
        '--l-accent': t.accent ?? DEFAULT_THEME.accent,
        '--l-head': fontStack(t.headingFont ?? DEFAULT_THEME.headingFont),
        '--l-body': fontStack(t.bodyFont ?? DEFAULT_THEME.bodyFont),
        '--l-radius': t.corners === 'square' ? '0' : t.corners === 'round' ? '999px' : '7px'
    }
}
const LOOK_KEYS = ['primary', 'accent', 'dark', 'soft', 'headingFont', 'bodyFont', 'corners'] as const
function pickLook(name: string) {
    const p = THEME_PRESETS.find(x => x.name === name)
    form.palette = name
    if (!p) return
    const t = { ...DEFAULT_THEME, ...p.theme }
    form.theme = Object.fromEntries(LOOK_KEYS.map(k => [k, t[k]])) as Application['theme']
}
// Changing any one setting makes it their own look
function tweak<K extends keyof Application['theme']>(key: K, value: Application['theme'][K]) {
    if (form.palette === 'unsure' || THEME_PRESETS.some(p => p.name === form.palette)) {
        if (form.palette === 'unsure') pickLook('Slate')
        form.palette = 'custom'
    }
    form.theme = { ...form.theme, [key]: value }
}
const SHAPES = [{ value: 'square', label: 'Square' }, { value: 'soft', label: 'Soft' }, { value: 'round', label: 'Round' }] as const
// Every font they can pick, so the preview and the font lists show the real thing. Only loaded once they reach
// the Look and feel step, so the page itself opens fast.
const fontsWanted = ref(false)
watch(step, (n) => {
    if (n >= 4) fontsWanted.value = true
}, { immediate: true })
useHead(() => ({ link: fontsWanted.value ? [{ rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?${SITE_FONTS.map(f => `family=${f.css}`).join('&')}&display=swap` }] : [] }))

// Their logo: kept in the browser until they send the form (it can't go in the saved draft)
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']
const logoFile = ref<File | null>(null)
const logoUrl = ref('')
const logoError = ref('')
function onLogo(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0]
    ;(e.target as HTMLInputElement).value = ''
    if (!file) return
    logoError.value = ''
    if (!LOGO_TYPES.includes(file.type)) {
        logoError.value = 'That file type won’t work. Use a PNG, JPG or WebP image.'
        return
    }
    if (file.size > 5 * 1024 * 1024) {
        logoError.value = 'That image is over 5 MB. Try a smaller copy.'
        return
    }
    if (logoUrl.value) URL.revokeObjectURL(logoUrl.value)
    logoFile.value = file
    logoUrl.value = URL.createObjectURL(file)
    form.logo = 'yes'
}
function removeLogo() {
    if (logoUrl.value) URL.revokeObjectURL(logoUrl.value)
    logoFile.value = null
    logoUrl.value = ''
    form.logo = ''
}
onBeforeUnmount(() => logoUrl.value && URL.revokeObjectURL(logoUrl.value))
const previewPages = computed(() => form.pages.filter(p => p !== 'Home').slice(0, 3))
const lookName = computed(() => form.palette === 'unsure' ? 'Not sure yet' : form.palette === 'custom' ? 'Your own' : form.palette)

const kindLabel = computed(() => businessLabel(form.sector, form.sectorOther))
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
                                    <optgroup v-for="g in BUSINESS_TYPES" :key="g.name" :label="g.name">
                                        <option v-for="k in g.items" :key="k.key" :value="k.key">{{ k.label }}</option>
                                    </optgroup>
                                    <option value="other">Something else</option>
                                </select>
                                <small>Pick the closest. It helps us choose the right starting layout.</small>
                            </div>
                            <div v-if="form.sector === 'other'" class="field"><label for="ap-kind-other">What kind of business?</label><input id="ap-kind-other" v-model="form.sectorOther" class="inp" type="text" maxlength="80" placeholder="e.g. Mobile ice cream van"></div>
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
                                <small>A new domain costs extra, from {{ formatPence(Math.min(...Object.values(DOMAIN_PRICES))) }} a year on top of your plan. We confirm the price with you before buying. Using one you already own is free.</small>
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
                            <p class="hint">Make it feel like your business. It’s a starting point: everything can be changed later.</p>

                            <div class="site" :style="lookStyle(look)" aria-label="Preview of your site" role="img">
                                <div class="s-head">
                                    <img v-if="logoUrl" :src="logoUrl" alt="" class="s-logo">
                                    <b v-else class="s-name">{{ form.business || 'Your business' }}</b>
                                    <span class="s-nav"><span v-for="p in previewPages" :key="p">{{ p }}</span></span>
                                    <span class="s-btn small">Contact</span>
                                </div>
                                <div class="s-hero">
                                    <span class="s-eyebrow">{{ form.town || 'Your town' }}</span>
                                    <span class="s-h">{{ form.business || 'Your business' }}</span>
                                    <span class="s-p">{{ (form.about || 'A sentence about what you do and who you do it for.').slice(0, 110) }}</span>
                                    <span class="s-row"><span class="s-btn">Get in touch</span><span class="s-btn ghost">Our work</span></span>
                                </div>
                                <div class="s-cards">
                                    <span v-for="p in (previewPages.length ? previewPages : ['Services', 'About', 'Contact'])" :key="p" class="s-card"><b>{{ p }}</b><i /><i class="short" /></span>
                                </div>
                                <div class="s-foot"><span>© {{ form.business || 'Your business' }}</span></div>
                            </div>

                            <div class="field">
                                <span id="ap-look-l" class="lbl">Start from a look</span>
                                <div class="presets" role="radiogroup" aria-labelledby="ap-look-l">
                                    <button v-for="p in THEME_PRESETS" :key="p.name" type="button" role="radio" class="preset" :aria-checked="form.palette === p.name" @click="pickLook(p.name)">
                                        <span class="dots" :style="lookStyle(p.theme)" aria-hidden="true"><i class="d1" /><i class="d2" /><i class="d3" /></span>
                                        <span :style="{ fontFamily: fontStack(p.theme.headingFont ?? DEFAULT_THEME.headingFont) }">{{ p.name }}</span>
                                    </button>
                                    <button type="button" role="radio" class="preset" :aria-checked="form.palette === 'unsure'" @click="form.palette = 'unsure'; form.theme = {}">Not sure yet</button>
                                </div>
                                <small v-if="form.palette === 'custom'">You’ve made it your own. Pick a look above to start again.</small>
                            </div>

                            <div class="tweaks">
                                <div class="field">
                                    <label for="ap-primary">Main colour</label>
                                    <span class="colour"><input id="ap-primary" type="color" :value="look.primary" @input="tweak('primary', ($event.target as HTMLInputElement).value.toUpperCase())"><code>{{ look.primary }}</code></span>
                                    <small>Buttons and highlights</small>
                                </div>
                                <div class="field">
                                    <label for="ap-accent">Accent colour</label>
                                    <span class="colour"><input id="ap-accent" type="color" :value="look.accent" @input="tweak('accent', ($event.target as HTMLInputElement).value.toUpperCase())"><code>{{ look.accent }}</code></span>
                                    <small>Small touches that stand out</small>
                                </div>
                                <div class="field">
                                    <label for="ap-dark">Dark colour</label>
                                    <span class="colour"><input id="ap-dark" type="color" :value="look.dark" @input="tweak('dark', ($event.target as HTMLInputElement).value.toUpperCase())"><code>{{ look.dark }}</code></span>
                                    <small>Headings and the footer</small>
                                </div>
                                <div class="field">
                                    <label for="ap-soft">Background tint</label>
                                    <span class="colour"><input id="ap-soft" type="color" :value="look.soft" @input="tweak('soft', ($event.target as HTMLInputElement).value.toUpperCase())"><code>{{ look.soft }}</code></span>
                                    <small>Behind cards and sections</small>
                                </div>
                                <div class="field">
                                    <label for="ap-hfont">Heading font</label>
                                    <select id="ap-hfont" class="inp" :value="look.headingFont" :style="{ fontFamily: fontStack(look.headingFont) }" @change="tweak('headingFont', ($event.target as HTMLSelectElement).value)">
                                        <option v-for="f in SITE_FONTS" :key="f.name" :value="f.name" :style="{ fontFamily: f.stack }">{{ f.name }}</option>
                                    </select>
                                </div>
                                <div class="field">
                                    <label for="ap-bfont">Text font</label>
                                    <select id="ap-bfont" class="inp" :value="look.bodyFont" :style="{ fontFamily: fontStack(look.bodyFont) }" @change="tweak('bodyFont', ($event.target as HTMLSelectElement).value)">
                                        <option v-for="f in SITE_FONTS" :key="f.name" :value="f.name" :style="{ fontFamily: f.stack }">{{ f.name }}</option>
                                    </select>
                                </div>
                                <div class="field wide">
                                    <span id="ap-shape-l" class="lbl">Button shape</span>
                                    <div class="seg" role="radiogroup" aria-labelledby="ap-shape-l">
                                        <button v-for="sh in SHAPES" :key="sh.value" type="button" role="radio" :aria-checked="look.corners === sh.value" @click="tweak('corners', sh.value)">
                                            <i :class="sh.value" aria-hidden="true" />{{ sh.label }}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div class="field">
                                <span id="ap-logo-l" class="lbl">Your logo <span class="opt">optional</span></span>
                                <div v-if="logoFile" class="logo-row">
                                    <span class="logo-box"><img :src="logoUrl" alt="Your logo"></span>
                                    <span class="logo-name">{{ logoFile.name }}<small>{{ Math.max(1, Math.round(logoFile.size / 1024)) }} KB · shown in the preview above</small></span>
                                    <button type="button" class="btn btn-plain btn-sm" @click="removeLogo">Remove</button>
                                </div>
                                <label v-else class="drop">
                                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" class="visually-hidden" aria-describedby="ap-logo-help" @change="onLogo">
                                    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 20h16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
                                    <span><b>Upload your logo</b><small id="ap-logo-help">PNG, JPG or WebP, up to 5 MB. A transparent background looks best.</small></span>
                                </label>
                                <p v-if="logoError" class="error-box" role="alert">{{ logoError }}</p>
                                <label v-if="!logoFile" class="radio small-radio"><input v-model="form.logo" type="checkbox" true-value="no" false-value=""> I don’t have a logo yet</label>
                            </div>

                            <div class="field"><label for="ap-colours">Anything else about the look? <span class="opt">optional</span></label><input id="ap-colours" v-model="form.colours" class="inp" type="text" maxlength="300" placeholder="e.g. match the navy and orange on the van, or sites you like"></div>
                        </fieldset>

                        <fieldset v-if="step === 5">
                            <legend>Check and send</legend>
                            <dl class="summary">
                                <div><dt>You <button type="button" class="change" @click="go(1)">Change</button></dt><dd>{{ form.name }}<br>{{ form.email }}<template v-if="form.phone"><br>{{ form.phone }}</template></dd></div>
                                <div><dt>Your business <button type="button" class="change" @click="go(2)">Change</button></dt><dd><b>{{ form.business }}</b>, {{ form.town }}<br>{{ kindLabel }}<template v-if="form.website"><br>{{ form.website }}</template><br><span class="quote">{{ form.about }}</span></dd></div>
                                <div><dt>Look and feel <button type="button" class="change" @click="go(4)">Change</button></dt><dd><span class="sum-look"><span v-if="form.palette !== 'unsure'" class="dots" :style="lookStyle(look)" aria-hidden="true"><i class="d1" /><i class="d2" /><i class="d3" /></span>{{ lookName }}<template v-if="form.palette !== 'unsure'"> · {{ look.headingFont }} and {{ look.bodyFont }}</template></span><template v-if="logoFile"><br>Logo: {{ logoFile.name }}</template><template v-else-if="form.logo === 'no'"><br>No logo yet</template><template v-if="form.colours"><br>{{ form.colours }}</template></dd></div>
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
.hint { color: var(--text-muted); margin: -8px 0 0; }
/* The live preview: a tiny homepage in their colours and fonts */
.site { background: var(--l-bg); border-radius: 12px; box-shadow: 0 0 0 1px var(--line), 0 14px 30px -18px rgb(46 52 69 / 40%); color: var(--l-text); font-family: var(--l-body); overflow: hidden; }
.s-head { align-items: center; border-bottom: 1px solid color-mix(in srgb, var(--l-dark) 10%, transparent); display: flex; gap: 14px; padding: 12px 18px; }
.s-logo { max-height: 32px; max-width: 140px; object-fit: contain; }
.s-name { color: var(--l-dark); font-family: var(--l-head); font-size: 16px; white-space: nowrap; }
.s-nav { display: flex; flex: 1; font-size: 13px; gap: 14px; justify-content: flex-end; min-width: 0; overflow: hidden; white-space: nowrap; }
.s-hero { display: flex; flex-direction: column; gap: 8px; padding: 26px 18px 24px; }
.s-eyebrow { color: var(--l-accent); font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.s-h { color: var(--l-dark); font-family: var(--l-head); font-size: clamp(22px, 4vw, 30px); font-weight: 700; letter-spacing: -.02em; line-height: 1.1; overflow-wrap: anywhere; }
.s-p { font-size: 14px; line-height: 1.5; max-width: 46ch; }
.s-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
.s-btn { background: var(--l-primary); border-radius: var(--l-radius); color: #fff; font-size: 13px; font-weight: 700; padding: 8px 14px; white-space: nowrap; }
.s-btn.small { font-size: 12px; padding: 6px 11px; }
.s-btn.ghost { background: transparent; box-shadow: inset 0 0 0 1.5px var(--l-primary); color: var(--l-primary); }
.s-cards { background: var(--l-soft); display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); padding: 16px 18px; }
.s-card { background: var(--l-bg); border-radius: calc(min(var(--l-radius), 10px)); display: flex; flex-direction: column; gap: 6px; padding: 12px; }
.s-card b { color: var(--l-dark); font-family: var(--l-head); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.s-card i { background: color-mix(in srgb, var(--l-text) 22%, transparent); border-radius: 3px; display: block; height: 5px; }
.s-card i.short { width: 60%; }
.s-foot { background: var(--l-dark); color: color-mix(in srgb, #fff 75%, transparent); font-size: 11px; padding: 10px 18px; }
.presets { display: flex; flex-wrap: wrap; gap: 8px; }
.preset { align-items: center; background: var(--white); border: 0; border-radius: 999px; box-shadow: inset 0 0 0 1px var(--line); color: var(--text); cursor: pointer; display: inline-flex; font: inherit; font-size: 14.5px; font-weight: 600; gap: 8px; padding: 7px 14px 7px 8px; }
.preset:last-child { padding-left: 14px; }
.preset[aria-checked="true"] { box-shadow: inset 0 0 0 2px var(--heather), 0 0 0 4px color-mix(in srgb, var(--heather) 14%, transparent); }
.preset:focus-visible, .seg button:focus-visible { outline: 3px solid var(--lichen); outline-offset: 2px; }
.dots { display: inline-flex; }
.dots i { border-radius: 50%; box-shadow: 0 0 0 2px var(--white); display: block; height: 18px; width: 18px; }
.dots i + i { margin-left: -5px; }
.dots .d1 { background: var(--l-primary); }
.dots .d2 { background: var(--l-accent); }
.dots .d3 { background: var(--l-dark); }
.tweaks { display: grid; gap: 16px 20px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.tweaks .wide { grid-column: 1 / -1; }
.colour { align-items: center; box-shadow: inset 0 0 0 1px var(--line); border-radius: 10px; display: flex; gap: 10px; padding: 5px 12px 5px 5px; }
.colour input { background: none; border: 0; border-radius: 7px; cursor: pointer; height: 34px; padding: 0; width: 46px; }
.colour code { color: var(--text-body); font-size: 13.5px; }
.seg { background: var(--mist); border-radius: 10px; display: flex; gap: 4px; padding: 4px; }
.seg button { align-items: center; background: none; border: 0; border-radius: 7px; color: var(--text-body); cursor: pointer; display: flex; flex: 1; font: inherit; font-size: 14px; font-weight: 600; gap: 8px; justify-content: center; padding: 8px; }
.seg button[aria-checked="true"] { background: var(--white); box-shadow: 0 1px 3px rgb(46 52 69 / 18%); color: var(--quarry); }
.seg i { border: 2px solid currentColor; display: block; height: 12px; width: 22px; }
.seg i.soft { border-radius: 4px; }
.seg i.round { border-radius: 999px; }
.drop { align-items: center; border: 2px dashed var(--line); border-radius: 12px; color: var(--heather); cursor: pointer; display: flex; gap: 14px; padding: 16px 18px; }
.drop:hover, .drop:focus-within { border-color: var(--heather); background: var(--mist); }
.drop span { display: flex; flex-direction: column; }
.drop b { color: var(--quarry); }
.drop small { color: var(--text-muted); font-size: 13px; }
.logo-row { align-items: center; display: flex; gap: 14px; }
.logo-box { align-items: center; background: repeating-conic-gradient(#eef0f3 0% 25%, #fff 0% 50%) 50% / 14px 14px; border-radius: 8px; box-shadow: inset 0 0 0 1px var(--line); display: flex; height: 56px; justify-content: center; width: 96px; }
.logo-box img { max-height: 44px; max-width: 84px; object-fit: contain; }
.logo-name { display: flex; flex: 1; flex-direction: column; font-weight: 600; min-width: 0; overflow-wrap: anywhere; }
.logo-name small { color: var(--text-muted); font-weight: 500; }
.small-radio { font-size: 14.5px; }
.sum-look { align-items: center; display: inline-flex; flex-wrap: wrap; gap: 8px; }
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
    .tweaks { grid-template-columns: 1fr; }
    .s-nav { display: none; }
    .label { font-size: 13px; }
    .stepper li:not(.on) .label { color: transparent; }
}
</style>
