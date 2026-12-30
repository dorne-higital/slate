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
// Where form replies go and how their emails look are in Emails now
const general = reactive({ name: site.value?.name ?? '' })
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
// The address is asked for a part at a time; sites saved before get theirs split up (addressParts)
const business = reactive({ phone: savedBusiness.phone, email: savedBusiness.email, ...addressParts(savedBusiness), hoursNote: savedBusiness.hoursNote })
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
        Object.assign(business, { phone: res.business.phone, email: res.business.email || typedEmail, ...addressParts(res.business), hoursNote: res.business.hoursNote })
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
// What's in each one, so hiding it is never a guess
const { data: sectionStats } = await useAsyncData(`sections-${siteId}`, () => fetcher<{ counts: Record<string, number>, replies: number, pagesUsing: Record<string, number> }>(`/api/sites/${siteId}/sections`).catch(() => null))
const SECTION_ICONS: Record<string, string> = {
    blog: 'M3 4h12M3 9h12M3 14h7',
    projects: 'M2 4h6v5H2zM10 4h6v5h-6zM2 11h6v4H2zM10 11h6v4h-6z',
    events: 'M2 4h14v11H2zM2 8h14M6 2v4M12 2v4',
    forms: 'M2 4h14v10H2zM2 4l7 6 7-6',
    food: 'M5 2v5a2 2 0 0 0 4 0V2M7 2v14M13 2c-1.5 1-2 3-2 5s1 3 2 3v6'
}
const NOUNS: Record<string, [string, string]> = { blog: ['post', 'posts'], projects: ['project', 'projects'], events: ['event', 'events'], forms: ['form', 'forms'], food: ['menu', 'menus'] }
const plural = (n: number, [one, many]: [string, string]) => `${n} ${n === 1 ? one : many}`
/** "3 events · used on 2 pages", "Nothing in it yet" */
function sectionHolds(key: string) {
    const st = sectionStats.value
    if (!st) return ''
    const n = st.counts[key] ?? 0
    const pages = st.pagesUsing[key] ?? 0
    const parts = [n ? plural(n, NOUNS[key]!) : '']
    if (key === 'forms' && st.replies) parts.push(plural(st.replies, ['reply', 'replies']))
    if (pages) parts.push(`its blocks are on ${plural(pages, ['page', 'pages'])}`)
    return parts.filter(Boolean).join(' · ') || 'Nothing in it yet'
}
/** What stays on the live site while a section is hidden */
function hiddenNote(key: string) {
    const st = sectionStats.value
    const n = st?.counts[key] ?? 0
    const pages = st?.pagesUsing[key] ?? 0
    if (!n && !pages) return 'Hidden from your menu and the block library.'
    const kept = n ? `Your ${plural(n, NOUNS[key]!)} ${n === 1 ? 'is' : 'are'} kept${key === 'projects' || key === 'events' || key === 'blog' ? ', and their pages stay live' : ''}` : 'Nothing is deleted'
    return `Hidden from your menu and the block library. ${kept}${pages ? `. The ${plural(pages, ['page', 'pages'])} using its blocks still show them` : ''}.`
}
const blockNames = (blocks: string[]) => blocks.map(t => findBlockType(t)?.name ?? t).join(', ')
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

// ── Customer accounts: shown once Slate has switched them on in the client's agreement ──
const customersIncluded = computed(() => !!(site.value as { billing?: { limits?: { customerAccounts?: boolean } } } | null)?.billing?.limits?.customerAccounts)
const customers = reactive(cleanCustomerSettings((site.value as { customers?: unknown } | null)?.customers))
const customersState = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')
const customersError = ref('')
async function saveCustomers() {
    customersState.value = 'saving'
    customersError.value = ''
    try {
        Object.assign(customers, await $fetch<CustomerSettings>(`/api/sites/${siteId}/customers-settings`, { method: 'PUT', body: customers }))
        await refreshMe()
        customersState.value = 'saved'
    } catch (e) {
        customersError.value = (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t save. Please try again.'
        customersState.value = 'error'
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
                <p>The name visitors see.</p>
            </div>
            <div class="panel set-body">
                <p v-if="generalState === 'error'" class="error-box" role="alert">{{ generalError }}</p>
                <div class="field"><label for="sn">Site name</label><input id="sn" v-model="general.name" class="inp" type="text" maxlength="80" :disabled="!isAdmin"></div>
                <p class="help">Where form replies are emailed, and how that email and your customers’ emails look, are in <NuxtLink :to="`/sites/${siteId}/emails`">Emails</NuxtLink>.</p>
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
                <fieldset class="addr" :disabled="!isAdmin">
                    <legend>Address</legend>
                    <span class="help">Leave the street and postcode empty if customers don’t visit you. The town on its own still tells Google where you work.</span>
                    <div class="field">
                        <label for="ba">Street</label>
                        <textarea id="ba" v-model="business.street" class="inp" rows="2" maxlength="200" placeholder="Unit 5, Example Street" />
                        <span class="help">One line per row, like a unit number then the street.</span>
                    </div>
                    <div class="pair">
                        <div class="field"><label for="bt">Town or city</label><input id="bt" v-model="business.town" class="inp" maxlength="80" placeholder="Warrington" autocomplete="address-level2"></div>
                        <div class="field"><label for="bpc">Postcode</label><input id="bpc" v-model="business.postcode" class="inp" maxlength="12" placeholder="WA1 2AB" autocomplete="postal-code"></div>
                    </div>
                </fieldset>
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
                <p>Turn on the parts of Slate your business uses, and turn off the ones it doesn’t, so your menu and block library only show what you need.</p>
                <p>Turning one off never deletes anything. Turn it back on and everything is where you left it.</p>
            </div>
            <div class="set-body secs">
                <p v-if="sectionsState === 'error'" class="error-box" role="alert">Couldn’t save. Please try again.</p>
                <p v-if="!isAdmin" class="muted">Only owners and admins can change these.</p>
                <article v-for="s in OPTIONAL_SECTIONS" :key="s.key" class="panel sec-card" :class="{ off: hiddenSections.includes(s.key) }">
                    <div class="sec-top">
                        <span class="sec-icon" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 18 18"><path :d="SECTION_ICONS[s.key]" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
                        <span class="sec-name">
                            <b :id="`sec-${s.key}`">{{ s.label }}</b>
                            <span class="muted small">{{ sectionHolds(s.key) }}</span>
                        </span>
                        <label class="switch">
                            <input
                                type="checkbox" role="switch" :checked="!hiddenSections.includes(s.key)" :aria-labelledby="`sec-${s.key}`"
                                :disabled="!isAdmin || sectionsState === 'saving'" @change="toggleSection(s.key)"
                            >
                            <span class="track" aria-hidden="true"><i /></span>
                            <span class="sw-text" aria-hidden="true">{{ hiddenSections.includes(s.key) ? 'Off' : 'On' }}</span>
                        </label>
                    </div>
                    <p class="sec-about">{{ s.about }}</p>
                    <p class="sec-meta"><b>Good for</b> {{ s.goodFor }}.</p>
                    <p class="sec-meta"><b>Blocks</b> {{ blockNames(s.blocks) }}</p>
                    <p v-if="hiddenSections.includes(s.key)" class="sec-note" role="status">{{ hiddenNote(s.key) }}</p>
                </article>
                <span v-if="sectionsState === 'saved'" class="muted" role="status">Saved. Your menu has been updated.</span>
            </div>
        </section>

        <section v-if="customersIncluded" id="customers" class="set" aria-labelledby="ca-h">
            <div class="set-info">
                <h2 id="ca-h">Customer accounts</h2>
                <p>Customers sign in with an email link, with no password, to see and cancel their bookings.</p>
                <p><b>Good for</b> classes, workshops and venues.</p>
            </div>
            <form class="set-body panel cust" @submit.prevent="saveCustomers">
                <p v-if="!isAdmin" class="muted">Only owners and admins can change these.</p>
                <label class="switch">
                    <input v-model="customers.on" type="checkbox" role="switch" aria-labelledby="ca-on" :disabled="!isAdmin">
                    <span class="track" aria-hidden="true"><i /></span>
                    <b id="ca-on">Customer accounts</b>
                    <span class="sw-text" aria-hidden="true">{{ customers.on ? 'On' : 'Off' }}</span>
                </label>
                <template v-if="customers.on">
                    <div class="field">
                        <label for="ca-signin">Sign in, in your header</label>
                        <select id="ca-signin" v-model="customers.signIn" class="inp" :disabled="!isAdmin">
                            <option value="link">A link</option>
                            <option value="button">A button</option>
                            <option value="none">Don’t show</option>
                        </select>
                        <span class="muted small">Signed in, it shows their initials and goes to their account. Without it, they can still go to /account.</span>
                    </div>
                    <div class="field">
                        <label class="check"><input v-model="customers.cancel" type="checkbox" :disabled="!isAdmin"> Customers can cancel their own bookings</label>
                        <span v-if="customers.cancel" class="row small">Up to <input v-model.number="customers.cancelHours" class="inp hours" type="number" min="0" max="720" aria-label="Hours before it starts" :disabled="!isAdmin"> hours before it starts</span>
                        <span class="muted small">{{ customers.cancel ? 'After that, they’re asked to get in touch instead.' : 'They’re asked to get in touch to change a booking.' }}</span>
                    </div>
                    <label class="check"><input v-model="customers.prefill" type="checkbox" :disabled="!isAdmin"> Fill in name and email on booking forms for signed-in customers</label>
                </template>
                <p v-if="customersError" class="error-box" role="alert">{{ customersError }}</p>
                <span v-if="isAdmin" class="row">
                    <button class="btn btn-dark" type="submit" :disabled="customersState === 'saving'">{{ customersState === 'saving' ? 'Saving…' : 'Save' }}</button>
                    <span v-if="customersState === 'saved'" class="muted" role="status">Saved. It’s live now.</span>
                </span>
            </form>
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
.addr { border: 0; display: flex; flex-direction: column; gap: 12px; margin: 0; padding: 0; }
.addr legend { font-size: 14px; font-weight: 600; margin-bottom: 2px; padding: 0; }
.hours { border: 0; display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; }
.hours legend { font-size: 14px; font-weight: 600; margin-bottom: 6px; padding: 0; }
.day { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.day-name { font-size: 14px; font-weight: 500; width: 96px; }
.day-state { height: 38px; width: 130px; }
.day-time { height: 38px; width: 120px; }
.set-body.secs { align-content: start; display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); padding: 0; }
.set-body.secs > :not(.sec-card) { grid-column: 1 / -1; margin: 0; }
.sec-card { display: flex; flex-direction: column; gap: 6px; padding: 12px 14px; }
.sec-card p { margin: 0; }
.sec-card.off { background: var(--mist); }
.sec-card.off .sec-about, .sec-card.off .sec-name b { color: var(--muted); }
.sec-top { align-items: center; display: flex; gap: 8px; }
.sec-icon { align-items: center; background: var(--mist); border-radius: 6px; color: var(--quarry); display: inline-flex; flex: none; height: 28px; justify-content: center; width: 28px; }
.sec-card.off .sec-icon { background: var(--white); }
.sec-name { display: flex; flex: 1; flex-direction: column; min-width: 0; }
.sec-name b { font-size: 14px; }
.sec-name .small { font-size: 12px; line-height: 1.35; }
.sec-about { font-size: 13px; line-height: 1.45; }
.sec-meta { color: var(--text-muted); font-size: 12px; line-height: 1.4; }
.sec-meta b { color: var(--text-body, inherit); font-weight: 600; }
.small { font-size: 13px; }
.sec-note { background: var(--white); border-radius: 6px; font-size: 12px; line-height: 1.4; margin-top: auto !important; padding: 6px 8px; }
.cust { display: flex; flex-direction: column; gap: 16px; padding: 20px; }
.cust p { margin: 0; }
.cust .field { display: flex; flex-direction: column; gap: 6px; }
.cust .check { align-items: center; display: flex; font-size: 15px; gap: 10px; }
.cust .check input { accent-color: var(--quarry); height: 18px; width: 18px; }
.cust .row { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.cust .hours { height: 36px; width: 80px; }
.cust select.inp { max-width: 260px; }
.switch { align-items: center; cursor: pointer; display: inline-flex; flex: none; gap: 8px; min-height: 44px; position: relative; }
.switch input { height: 100%; inset: 0; margin: 0; opacity: 0; position: absolute; width: 100%; cursor: pointer; }
.switch .track { background: #c9d1cc; border-radius: 999px; display: inline-block; height: 24px; position: relative; transition: background .15s; width: 42px; }
.switch .track i { background: var(--white); border-radius: 50%; box-shadow: 0 1px 2px rgb(0 0 0 / 20%); height: 18px; left: 3px; position: absolute; top: 3px; transition: transform .15s; width: 18px; }
.switch input:checked + .track { background: var(--ok, #1f7a4d); }
.switch input:checked + .track i { transform: translateX(18px); }
.switch input:focus-visible + .track { outline: 2px solid var(--text); outline-offset: 2px; }
.switch input:disabled { cursor: default; }
.switch input:disabled + .track { opacity: .5; }
.sw-text { font-size: 14px; font-weight: 600; min-width: 24px; }
.sec-card .switch { gap: 5px; min-height: 32px; }
.sec-card .switch .track { height: 18px; width: 32px; }
.sec-card .switch .track i { height: 14px; left: 2px; top: 2px; width: 14px; }
.sec-card .switch input:checked + .track i { transform: translateX(14px); }
.sec-card .sw-text { font-size: 12px; min-width: 20px; }
@media (prefers-reduced-motion: reduce) { .switch .track, .switch .track i { transition: none; } }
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
.lbl-sm { font-size: 13px; font-weight: 700; }
</style>
