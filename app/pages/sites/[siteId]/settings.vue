<script setup lang="ts">
definePageMeta({ layout: 'cms', middleware: 'auth' })
const route = useRoute()
const siteId = String(route.params.siteId)
const siteRole = useSiteRole(siteId)
const fetcher = useRequestFetch()
const { me, refresh: refreshMe } = useMe()

const myRole = computed<SiteRole>(() => siteRole.value)
const isAdmin = computed(() => ROLE_RANK[myRole.value] >= ROLE_RANK.admin)
const isOwner = computed(() => myRole.value === 'owner')

const { data: site, refresh: refreshSite } = await useAsyncData(`site-${siteId}`, () => fetcher(`/api/sites/${siteId}`))
useHead({ title: 'Settings · Slate' })

// ── General ──
const general = reactive({ name: site.value?.name ?? '', replyEmail: site.value?.replyEmail ?? '', formEmail: cleanFormEmail(site.value?.formEmail) })
// What the form email will look like, with a made-up reply
const formEmailExample = computed(() => formEmailParts(general.formEmail, general.name || 'Your site', { name: 'Get in touch', fields: [{ label: 'Your name', kind: 'text' }] }, { 'Your name': 'Jane Smith' }, 'Contact'))
const generalState = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')
const generalError = ref('')
async function saveGeneral() {
    generalState.value = 'saving'
    try {
        await $fetch(`/api/sites/${siteId}`, { method: 'PATCH', body: general })
        await Promise.all([refreshSite(), refreshMe()])
        generalState.value = 'saved'
    } catch (err) {
        generalError.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t save. Please try again.'
        generalState.value = 'error'
    }
}

// ── Business details ──
type DayState = 'open' | 'closed' | 'none'
const savedBusiness = (site.value?.business as BusinessDetails | undefined) ?? cleanBusinessDetails({})
const business = reactive({ phone: savedBusiness.phone, email: savedBusiness.email, address: savedBusiness.address, hoursNote: savedBusiness.hoursNote })
const days = reactive(Object.fromEntries(DAY_KEYS.map((d) => {
    const h = savedBusiness.hours[d]
    return [d, { state: (h ? ('closed' in h ? 'closed' : 'open') : 'none') as DayState, open: h && !('closed' in h) ? h.open : '09:00', close: h && !('closed' in h) ? h.close : '17:00' }]
})) as Record<DayKey, { state: DayState, open: string, close: string }>)
function copyMonday() {
    for (const d of ['tue', 'wed', 'thu', 'fri'] as DayKey[]) Object.assign(days[d], { ...days.mon })
}
const businessState = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')
const businessError = ref('')
async function saveBusiness() {
    businessState.value = 'saving'
    businessError.value = ''
    const hours = Object.fromEntries(DAY_KEYS.flatMap(d => days[d].state === 'none' ? [] : [[d, days[d].state === 'closed' ? { closed: true } : { open: days[d].open, close: days[d].close }]]))
    try {
        const typedEmail = business.email.trim()
        const res = await $fetch<{ business: BusinessDetails }>(`/api/sites/${siteId}`, { method: 'PATCH', body: { business: { ...business, hours } } })
        Object.assign(business, { phone: res.business.phone, email: res.business.email || typedEmail, address: res.business.address, hoursNote: res.business.hoursNote })
        if (typedEmail && !res.business.email) businessError.value = 'That email address doesn’t look right, so it wasn’t saved. Check it and save again.'
        await refreshSite()
        businessState.value = businessError.value ? 'error' : 'saved'
    } catch {
        businessError.value = 'Couldn’t save. Please try again.'
        businessState.value = 'error'
    }
}
const businessPreview = computed(() => hoursLines(Object.fromEntries(DAY_KEYS.flatMap(d => days[d].state === 'none' ? [] : [[d, days[d].state === 'closed' ? { closed: true } : { open: days[d].open, close: days[d].close }]])) as BusinessDetails['hours']))

// ── Sections in the menu ──
const hiddenSections = ref<string[]>([...((site.value?.hiddenSections as string[] | undefined) ?? [])])
const sectionsState = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')
async function toggleSection(key: string) {
    const next = hiddenSections.value.includes(key) ? hiddenSections.value.filter(k => k !== key) : [...hiddenSections.value, key]
    const before = hiddenSections.value
    hiddenSections.value = next
    sectionsState.value = 'saving'
    try {
        await $fetch(`/api/sites/${siteId}`, { method: 'PATCH', body: { hiddenSections: next } })
        await refreshMe()
        sectionsState.value = 'saved'
    } catch {
        hiddenSections.value = before
        sectionsState.value = 'error'
    }
}

// ── Social links ──
const SOCIAL_LABELS: Record<SocialNetwork, { name: string, placeholder: string }> = {
    facebook: { name: 'Facebook', placeholder: 'facebook.com/yourpage' },
    instagram: { name: 'Instagram', placeholder: 'instagram.com/yourname' },
    x: { name: 'X (Twitter)', placeholder: 'x.com/yourname' },
    linkedin: { name: 'LinkedIn', placeholder: 'linkedin.com/company/yourbusiness' },
    tiktok: { name: 'TikTok', placeholder: 'tiktok.com/@yourname' },
    youtube: { name: 'YouTube', placeholder: 'youtube.com/@yourchannel' },
    pinterest: { name: 'Pinterest', placeholder: 'pinterest.com/yourname' },
    threads: { name: 'Threads', placeholder: 'threads.net/@yourname' }
}
const socials = reactive<Record<string, string>>({ ...((site.value?.socials as SiteSocials) ?? {}) })
const socialState = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')
async function saveSocials() {
    socialState.value = 'saving'
    try {
        const res = await $fetch<{ socials: SiteSocials }>(`/api/sites/${siteId}`, { method: 'PATCH', body: { socials } })
        for (const k of [...SOCIAL_NETWORKS, ...APP_STORES]) socials[k] = res.socials[k] ?? ''
        await refreshSite()
        socialState.value = 'saved'
    } catch {
        socialState.value = 'error'
    }
}

// ── Offline / delete ──
const offlineBusy = ref(false)
async function toggleOffline() {
    offlineBusy.value = true
    await $fetch(`/api/sites/${siteId}`, { method: 'PATCH', body: { offline: !site.value?.offline } })
    await refreshSite()
    offlineBusy.value = false
}
const deleting = ref(false)
const deleteConfirm = ref('')
const deleteError = ref('')
async function deleteSite() {
    deleteError.value = ''
    try {
        await $fetch(`/api/sites/${siteId}/delete`, { method: 'POST', body: { confirm: deleteConfirm.value } })
        await refreshMe()
        await navigateTo(me.value?.isPlatformAdmin ? '/admin' : me.value?.sites[0] ? `/sites/${me.value.sites[0].id}` : '/')
    } catch (err) {
        deleteError.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t delete the site.'
    }
}
</script>

<template>
    <div class="page">
        <div class="head">
            <h1>Settings</h1>
            <p class="lead">Your site’s name and contact details, links to your social media and apps, and the bigger switches.</p>
        </div>

        <section class="set" aria-labelledby="g-h">
            <div class="set-info">
                <h2 id="g-h">General</h2>
                <p>The name visitors see, and where new form replies are emailed.</p>
            </div>
            <div class="panel set-body">
                <p v-if="generalState === 'error'" class="error-box" role="alert">{{ generalError }}</p>
                <div class="pair">
                    <div class="field"><label for="sn">Site name</label><input id="sn" v-model="general.name" class="inp" type="text" maxlength="80" :disabled="!isAdmin"></div>
                    <div class="field">
                        <label for="se">Email for form replies</label>
                        <input id="se" v-model="general.replyEmail" class="inp" type="email" placeholder="hello@yourbusiness.co.uk" :disabled="!isAdmin">
                        <span class="help">Leave empty to use the site owner’s email.</span>
                    </div>
                </div>
                <fieldset class="field fe">
                    <legend class="lbl">Form emails</legend>
                    <span class="help">How the email about each new form reply looks in your inbox. It’s sent by Slate, and Reply goes to the person who filled it in.</span>
                    <div class="fe-from">
                        <span class="lbl-sm">Shows as from</span>
                        <label class="check"><input v-model="general.formEmail.from" type="radio" value="person" :disabled="!isAdmin"> The person who filled it in</label>
                        <label class="check"><input v-model="general.formEmail.from" type="radio" value="site" :disabled="!isAdmin"> {{ general.name || 'Your site' }} via Slate</label>
                    </div>
                    <label class="lbl-sm" for="fe-subject">Subject</label>
                    <input id="fe-subject" v-model="general.formEmail.subject" class="inp" type="text" :maxlength="FORM_EMAIL_SUBJECT_MAX" :placeholder="DEFAULT_FORM_EMAIL.subject" :disabled="!isAdmin">
                    <label class="lbl-sm" for="fe-message">Message</label>
                    <textarea id="fe-message" v-model="general.formEmail.message" class="inp" rows="4" :maxlength="FORM_EMAIL_MESSAGE_MAX" placeholder="Someone sent your {form} form on {page}." :disabled="!isAdmin" />
                    <span class="help">Shown above their answers. Leave empty for the standard line. In the subject and message, write <b>{name}</b> for their name, <b>{form}</b> for the form’s name and <b>{page}</b> for the page they sent it from.</span>
                    <label class="check"><input v-model="general.formEmail.button" type="checkbox" :disabled="!isAdmin"> Include an “Open in Slate” button</label>
                    <span class="help">Turn this off if you only use email for replies. The button still shows when someone’s files are too big to attach, as Slate is the only place to see them.</span>
                    <div class="fe-example" aria-live="polite">
                        <span class="muted">In your inbox:</span>
                        <b>{{ formEmailExample.fromName }}</b>
                        <span>{{ formEmailExample.subject }}</span>
                        <span class="fe-msg">{{ formEmailExample.message }}</span>
                        <span v-if="formEmailExample.button" class="muted">[Open in Slate]</span>
                    </div>
                </fieldset>
                <div class="field">
                    <span class="lbl">Free address</span>
                    <span class="mono">{{ site?.freeAddress }}</span>
                </div>
                <div v-if="isAdmin" class="row foot">
                    <button class="btn btn-dark" type="button" :disabled="generalState === 'saving'" @click="saveGeneral">{{ generalState === 'saving' ? 'Saving…' : 'Save' }}</button>
                    <span v-if="generalState === 'saved'" class="muted" role="status">Saved.</span>
                </div>
            </div>
        </section>

        <section class="set" aria-labelledby="bd-h">
            <div class="set-info">
                <h2 id="bd-h">Business details</h2>
                <p>How customers reach you. Contact blocks use these when their own boxes are empty, and the footer can show them (Layout › Footer). Search engines are told your opening hours too.</p>
            </div>
            <div class="panel set-body">
                <p v-if="businessState === 'error'" class="error-box" role="alert">{{ businessError }}</p>
                <div class="pair">
                    <div class="field"><label for="bp">Phone</label><input id="bp" v-model="business.phone" class="inp" type="tel" maxlength="40" placeholder="01234 567890" :disabled="!isAdmin"></div>
                    <div class="field"><label for="be">Email for customers</label><input id="be" v-model="business.email" class="inp" type="email" maxlength="120" placeholder="hello@yourbusiness.co.uk" :disabled="!isAdmin"></div>
                </div>
                <div class="field">
                    <label for="ba">Address</label>
                    <textarea id="ba" v-model="business.address" class="inp" rows="4" maxlength="300" placeholder="123 Example Street&#10;Your Town&#10;AB1 2CD" :disabled="!isAdmin" />
                    <span class="help">One line per row. Leave empty if customers don’t visit you.</span>
                </div>
                <fieldset class="hours" :disabled="!isAdmin">
                    <legend>Opening hours</legend>
                    <div v-for="d in DAY_KEYS" :key="d" class="day">
                        <label :for="`ds-${d}`" class="day-name">{{ dayName(d) }}</label>
                        <select :id="`ds-${d}`" v-model="days[d].state" class="inp day-state">
                            <option value="open">Open</option>
                            <option value="closed">Closed</option>
                            <option value="none">Don’t show</option>
                        </select>
                        <template v-if="days[d].state === 'open'">
                            <input v-model="days[d].open" class="inp day-time" type="time" :aria-label="`${dayName(d)} opens`">
                            <span class="muted">to</span>
                            <input v-model="days[d].close" class="inp day-time" type="time" :aria-label="`${dayName(d)} closes`">
                        </template>
                        <button v-if="d === 'mon' && days.mon.state !== 'none'" type="button" class="btn btn-plain btn-sm" @click="copyMonday">Same for Tuesday to Friday</button>
                    </div>
                    <div class="field">
                        <label for="bn">Note under the hours <span class="muted">(optional)</span></label>
                        <input id="bn" v-model="business.hoursNote" class="inp" maxlength="200" placeholder="e.g. Hours may vary over bank holidays">
                    </div>
                    <p v-if="businessPreview.length" class="help">Shows as: {{ businessPreview.join(' · ') }}</p>
                </fieldset>
                <div v-if="isAdmin" class="row foot">
                    <button class="btn btn-dark" type="button" :disabled="businessState === 'saving'" @click="saveBusiness">{{ businessState === 'saving' ? 'Saving…' : 'Save' }}</button>
                    <span v-if="businessState === 'saved'" class="muted" role="status">Saved.</span>
                </div>
            </div>
        </section>

        <section class="set" aria-labelledby="sec-h">
            <div class="set-info">
                <h2 id="sec-h">Sections in your menu</h2>
                <p>Show only the parts of Slate your business uses. Hiding one keeps everything in it, and its blocks come back when you show it again.</p>
            </div>
            <div class="panel set-body">
                <p v-if="sectionsState === 'error'" class="error-box" role="alert">Couldn’t save. Please try again.</p>
                <ul class="sections">
                    <li v-for="s in OPTIONAL_SECTIONS" :key="s.key">
                        <label class="sec-row">
                            <input type="checkbox" :checked="!hiddenSections.includes(s.key)" :disabled="!isAdmin || sectionsState === 'saving'" @change="toggleSection(s.key)">
                            <span><b>{{ s.label }}</b><span class="muted">{{ s.desc }}</span></span>
                        </label>
                    </li>
                </ul>
                <span v-if="sectionsState === 'saved'" class="muted" role="status">Saved. Your menu has been updated.</span>
            </div>
        </section>

        <section class="set" aria-labelledby="so-h">
            <div class="set-info">
                <h2 id="so-h">Social media</h2>
                <p>Shown as icons in your footer, and in your header if you turn that on in <NuxtLink :to="`/sites/${siteId}/layout`">Layout</NuxtLink>. Leave any you don’t use empty.</p>
            </div>
            <div class="panel set-body">
                <div class="soc-grid">
                    <div v-for="n in SOCIAL_NETWORKS" :key="n" class="field">
                        <label :for="`so-${n}`">{{ SOCIAL_LABELS[n].name }}</label>
                        <input :id="`so-${n}`" v-model="socials[n]" class="inp" type="url" inputmode="url" :placeholder="SOCIAL_LABELS[n].placeholder" :disabled="!isAdmin" autocomplete="off">
                    </div>
                </div>
                <div v-if="isAdmin" class="row foot">
                    <button class="btn btn-dark" type="button" :disabled="socialState === 'saving'" @click="saveSocials">{{ socialState === 'saving' ? 'Saving…' : 'Save' }}</button>
                    <span v-if="socialState === 'saved'" class="muted" role="status">Saved.</span>
                    <span v-if="socialState === 'error'" class="err" role="alert">Couldn’t save. Check the addresses and try again.</span>
                </div>
            </div>
        </section>

        <section class="set" aria-labelledby="as-h">
            <div class="set-info">
                <h2 id="as-h">App store links</h2>
                <p>Got an app? Showcase blocks can then show App Store and Google Play buttons, plus a QR code that sends each phone to the right store.</p>
            </div>
            <div class="panel set-body">
                <div class="pair">
                    <div class="field">
                        <label for="as-ios">App Store (iPhone)</label>
                        <input id="as-ios" v-model="socials.appStore" class="inp" type="url" inputmode="url" placeholder="apps.apple.com/gb/app/…" :disabled="!isAdmin" autocomplete="off">
                    </div>
                    <div class="field">
                        <label for="as-play">Google Play (Android)</label>
                        <input id="as-play" v-model="socials.googlePlay" class="inp" type="url" inputmode="url" placeholder="play.google.com/store/apps/details?id=…" :disabled="!isAdmin" autocomplete="off">
                    </div>
                </div>
                <div v-if="isAdmin" class="row foot">
                    <button class="btn btn-dark" type="button" :disabled="socialState === 'saving'" @click="saveSocials">{{ socialState === 'saving' ? 'Saving…' : 'Save' }}</button>
                    <span v-if="socialState === 'saved'" class="muted" role="status">Saved. Links that aren’t App Store or Google Play pages are left out.</span>
                </div>
            </div>
        </section>

        <section class="set" aria-labelledby="pd-h">
            <div class="set-info">
                <h2 id="pd-h">People and your data</h2>
                <p>Who can work on this site, and a copy of everything in it.</p>
            </div>
            <div class="panel set-body list">
                <div class="line">
                    <span class="line-text"><b>People</b><span class="muted">Invite people, change what they can do, or leave this site.</span></span>
                    <NuxtLink class="btn btn-ghost btn-sm" :to="`/sites/${siteId}/people`">Go to People</NuxtLink>
                </div>
                <div v-if="isAdmin" class="line">
                    <span class="line-text"><b>Download everything</b><span class="muted">A zip of your pages, posts, menus, form replies (as spreadsheets) and images.</span></span>
                    <a class="btn btn-ghost btn-sm" :href="`/api/sites/${siteId}/export`" download>Download a copy</a>
                </div>
            </div>
        </section>

        <section v-if="isAdmin" class="set" aria-labelledby="x-h">
            <div class="set-info">
                <h2 id="x-h">Offline or delete</h2>
                <p>Pause the site while you work on it, or remove it for good.</p>
            </div>
            <div class="panel set-body list danger-zone">
                <div class="line">
                    <span class="line-text"><b>{{ site?.offline ? 'Your site is offline' : 'Take the site offline' }}</b><span class="muted">{{ site?.offline ? 'Visitors see your Offline page.' : 'Visitors see your Offline page (edit it in Pages › System pages). Everything stays saved and you can turn it back on.' }}</span></span>
                    <button class="btn btn-sm" :class="site?.offline ? 'btn-dark' : 'btn-danger'" type="button" :disabled="offlineBusy" @click="toggleOffline">{{ site?.offline ? 'Put back online' : 'Take offline' }}</button>
                </div>
                <div v-if="isOwner" class="line">
                    <span class="line-text"><b>Delete this site</b><span class="muted">Gone straight away for everyone. We keep a copy for 30 days in case you change your mind.</span></span>
                    <button v-if="!deleting" class="btn btn-danger btn-sm" type="button" @click="deleting = true">Delete site</button>
                </div>
                <form v-if="deleting" class="confirm" @submit.prevent="deleteSite">
                    <label for="del-confirm">Type <b>{{ site?.name }}</b> to confirm</label>
                    <input id="del-confirm" v-model="deleteConfirm" class="inp" type="text" autocomplete="off">
                    <p v-if="deleteError" class="err" role="alert">{{ deleteError }}</p>
                    <div class="row">
                        <button class="btn btn-sm del" type="submit">Delete this site</button>
                        <button class="btn btn-plain btn-sm" type="button" @click="deleting = false">Keep it</button>
                    </div>
                </form>
            </div>
        </section>
    </div>
</template>

<style scoped>
textarea.inp { height: auto; line-height: 1.5; padding: 10px 12px; resize: vertical; }
.hours { border: 0; display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; }
.hours legend { font-size: 14px; font-weight: 600; margin-bottom: 6px; padding: 0; }
.day { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.day-name { font-size: 14px; font-weight: 500; width: 96px; }
.day-state { height: 38px; width: 130px; }
.day-time { height: 38px; width: 120px; }
.sections { display: flex; flex-direction: column; gap: 4px; list-style: none; margin: 0; padding: 0; }
.sec-row { align-items: center; border-radius: var(--radius); cursor: pointer; display: flex; gap: 12px; min-height: 48px; padding: 6px 4px; }
.sec-row input { flex: none; height: 20px; width: 20px; }
.sec-row > span { display: flex; flex-direction: column; }
.sec-row b { font-size: 15px; }
.sec-row .muted { font-size: 14px; }
.page { display: flex; flex-direction: column; gap: 0; max-width: 1080px; }
.head { padding-bottom: 28px; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
.lead { color: var(--text-body); font-size: 15px; line-height: 1.6; margin: 6px 0 0; }
h2 { font-size: 17px; margin: 0; }
/* One row per section: what it is on the left, the settings on the right */
.set { border-top: 1px solid var(--line); display: grid; gap: 16px 40px; grid-template-columns: minmax(0, 280px) minmax(0, 1fr); padding: 28px 0; }
.set-info { display: flex; flex-direction: column; gap: 6px; }
.set-info p { color: var(--text-muted); font-size: 14px; line-height: 1.55; margin: 0; }
.set-body { display: flex; flex-direction: column; gap: 18px; padding: 22px; }
.set-body.list { gap: 0; padding: 0; }
.line { align-items: center; display: flex; flex-wrap: wrap; gap: 12px 20px; justify-content: space-between; padding: 18px 22px; }
.line + .line { border-top: 1px solid var(--line-soft); }
.line-text { display: flex; flex: 1 1 260px; flex-direction: column; gap: 3px; }
.line-text b { font-size: 15px; }
.line-text .muted { font-size: 14px; line-height: 1.5; }
.pair { display: grid; gap: 16px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.foot { border-top: 1px solid var(--line-soft); margin: 0 -22px -22px; padding: 14px 22px; }
.help { color: var(--text-muted); font-size: 13px; }
.field label, .lbl { font-size: 14px; font-weight: 600; }
.inp { font-size: 15px; height: 42px; }
.mono { font-family: ui-monospace, monospace; font-size: 14px; }
.row { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; }
.self-start { align-self: flex-start; }
.ph { align-items: center; display: flex; justify-content: space-between; padding: 16px 20px; }
.inset { margin: 0 20px 12px; }
.scroll { overflow-x: auto; }
.tbl { min-width: 560px; }
.person { align-items: center; display: flex; gap: 12px; }
.avatar { align-items: center; background: var(--heather); border-radius: 50%; color: var(--white); display: flex; flex: none; font-size: 13px; font-weight: 700; height: 34px; justify-content: center; width: 34px; }
.avatar.dashed { background: transparent; border: 2px dashed var(--input-border); color: var(--text-muted); }
.person-text { display: flex; flex-direction: column; }
.person-text b { font-size: 15px; }
.role { font-weight: 600; }
.role-select { background: var(--white); border: 1.5px solid var(--line); border-radius: var(--radius); font: inherit; font-size: 14px; font-weight: 600; height: 34px; padding: 0 8px; }
.small { font-size: 14px; }
.end { text-align: right; }
.danger { color: var(--danger); }
.pending td { background: #fafbfc; }
.invite { border-top: 1px solid var(--line-soft); display: flex; flex-direction: column; gap: 12px; padding: 16px 20px 20px; }
.invite-row { align-items: flex-end; display: flex; flex-wrap: wrap; gap: 12px; }
.grow { flex: 1 1 200px; }
.link-box { background: var(--paper); border-radius: var(--radius); display: flex; flex-direction: column; gap: 8px; padding: 12px; }
.link-row { display: flex; gap: 8px; }
.link-row .inp { flex: 1; }
.danger-zone { box-shadow: 0 0 0 1px #e3b2ac; }
.dz-row { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; }
.dz-row.top { border-top: 1px solid var(--line-soft); padding-top: 14px; }
.dz-text { color: var(--text-body); flex: 1; font-size: 14px; line-height: 1.5; min-width: 220px; }
.btn-danger { background: var(--white); box-shadow: inset 0 0 0 1.5px #e3b2ac; color: var(--danger); }
.btn-danger:hover { box-shadow: inset 0 0 0 1.5px var(--danger); color: var(--danger); }
.confirm { background: #fbeceb; border-radius: var(--radius); display: flex; flex-direction: column; gap: 10px; margin: 0 22px 18px; padding: 14px; }
.confirm label { font-size: 14px; }
.err { color: var(--danger); font-size: 14px; margin: 0; }
.del { background: var(--danger); color: var(--white); }
.soc-grid { display: grid; gap: 14px 16px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
@media (max-width: 900px) {
    .set { grid-template-columns: minmax(0, 1fr); padding: 22px 0; }
}
@media (max-width: 560px) {
    .pair, .soc-grid { grid-template-columns: minmax(0, 1fr); }
}
.fe { border: 0; display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; }
.fe-from { display: flex; flex-direction: column; gap: 6px; margin: 4px 0 6px; }
.lbl-sm { font-size: 13px; font-weight: 700; }
.fe .check { align-items: center; display: flex; font-size: 14px; font-weight: 400; gap: 8px; }
.fe-msg { color: var(--body, inherit); margin-top: 6px; white-space: pre-wrap; }
.fe-example { background: var(--mist); border-radius: var(--radius); display: flex; flex-direction: column; font-size: 14px; gap: 2px; padding: 10px 14px; }
</style>
