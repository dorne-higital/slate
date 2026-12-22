<script setup lang="ts">
// Applications from slatecms.co.uk/get-started: read them, create the account and site, build it, send the login link.
definePageMeta({ middleware: 'auth' })
const { me } = useMe()
if (me.value && !me.value.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
useHead({ title: 'Applications · Slate admin' })
// The front page's demo sites, to name the one an applicant liked
const { data: demos } = await useFetch<ShowcaseCard[]>('/api/marketing/showcase', { default: () => [] })
const demoOf = (a: { answers: { demo?: string } }) => a.answers.demo ? demos.value.find(d => d.slug === a.answers.demo) ?? { slug: a.answers.demo, name: a.answers.demo, url: '' } : null

interface Row {
    id: string
    status: 'new' | 'approved' | 'invited' | 'declined'
    email: string
    name: string
    business: string
    answers: Application
    source: string
    landing: string | null
    adminNote: string | null
    userId: string | null
    siteId: string | null
    invitedAt: string | null
    createdAt: string
    linkLive: boolean
    hasLogo: boolean
}
const { data: rows, refresh } = await useAsyncData('admin-applications', () => useRequestFetch()<Row[]>('/api/admin/applications'))
const filter = ref<'new' | 'approved' | 'invited' | 'declined' | 'all'>('new')
const FILTERS = [
    { key: 'new', label: 'New' },
    { key: 'approved', label: 'Being built' },
    { key: 'invited', label: 'Login sent' },
    { key: 'declined', label: 'Declined' },
    { key: 'all', label: 'All' }
] as const
const count = (k: string) => (rows.value ?? []).filter(r => k === 'all' || r.status === k).length
const shown = computed(() => (rows.value ?? []).filter(r => filter.value === 'all' || r.status === filter.value))
const openId = ref<string | null>(null)
const open = computed(() => rows.value?.find(r => r.id === openId.value) ?? null)
watch(shown, (list) => {
    if (!list.some(r => r.id === openId.value)) openId.value = list[0]?.id ?? null
}, { immediate: true })

// Their look: the starting palette, then their own changes
const lookOf = (a: Row) => ({ ...DEFAULT_THEME, ...(THEME_PRESETS.find(p => p.name === a.answers.palette)?.theme ?? {}), ...(a.answers.theme ?? {}) })
const KIND = (a: Row) => businessLabel(a.answers.sector, a.answers.sectorOther)
const PLAN = (key: string) => findPlan(key)?.name ?? 'Not sure yet'
// From the enquiry chat on the home page rather than Get started: fewer questions, a budget and timing instead
const fromChat = (a: Row) => !!(a.answers.need || a.answers.pageCount || a.answers.budget || a.answers.timing)
const subtitle = (a: Row) => [fromChat(a) ? 'Enquiry' : KIND(a), a.answers.town && `in ${a.answers.town}`].filter(Boolean).join(' ')
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

const toggleStart = (key: string) => (startHidden.value = startHidden.value.includes(key) ? startHidden.value.filter(k => k !== key) : [...startHidden.value, key])
const busy = ref('')
const error = ref('')
const link = ref<{ id: string, url: string, emailed: boolean } | null>(null)
const confirmDecline = ref(false)
const note = ref('')
// The CMS sections their site starts with: ticked from their kind of business, changeable before creating
const startHidden = ref<string[]>([])
watch(open, (a) => {
    startHidden.value = a ? defaultHiddenSections(a.answers.sector) : []
    note.value = a?.adminNote ?? ''
    error.value = ''
    confirmDecline.value = false
}, { immediate: true })

async function act(kind: 'create' | 'invite' | 'decline' | 'reopen' | 'note') {
    const a = open.value
    if (!a) return
    busy.value = kind
    error.value = ''
    try {
        if (kind === 'create') await $fetch(`/api/admin/applications/${a.id}/create`, { method: 'POST', body: { hiddenSections: startHidden.value } })
        if (kind === 'invite') {
            const r = await $fetch<{ link: string, emailed: boolean }>(`/api/admin/applications/${a.id}/invite`, { method: 'POST' })
            link.value = { id: a.id, url: r.link, emailed: r.emailed }
        }
        if (kind === 'decline' || kind === 'reopen') await $fetch(`/api/admin/applications/${a.id}`, { method: 'PATCH', body: { status: kind === 'decline' ? 'declined' : 'new', adminNote: note.value } })
        if (kind === 'note') await $fetch(`/api/admin/applications/${a.id}`, { method: 'PATCH', body: { adminNote: note.value } })
        await refresh()
        refreshNuxtData('admin-applications-new')
        if (kind !== 'note') openId.value = a.id
        if (kind === 'create') filter.value = 'approved'
        if (kind === 'invite') filter.value = 'invited'
        if (kind === 'decline') filter.value = 'declined'
        if (kind === 'reopen') filter.value = 'new'
    } catch (err) {
        error.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'That didn’t work. Try again.'
    } finally {
        busy.value = ''
        confirmDecline.value = false
    }
}
// Deleting: type the business name to confirm (the server checks it too)
const deleting = ref(false)
const delTyped = ref('')
const delWithAccount = ref(true)
watch(openId, () => (deleting.value = false))
const delMatches = computed(() => !!open.value && delTyped.value.trim().toLowerCase() === open.value.business.trim().toLowerCase())
function startDelete() {
    deleting.value = true
    delTyped.value = ''
    delWithAccount.value = true
    error.value = ''
    nextTick(() => document.getElementById('del-confirm')?.focus())
}
async function removeApp() {
    const a = open.value
    if (!a || !delMatches.value) return
    busy.value = 'delete'
    error.value = ''
    try {
        await $fetch(`/api/admin/applications/${a.id}/delete`, { method: 'POST', body: { withAccount: !!a.userId && delWithAccount.value, confirm: delTyped.value } })
        deleting.value = false
        await refresh()
        refreshNuxtData('admin-applications-new')
    } catch (err) {
        error.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t delete it. Try again.'
    } finally {
        busy.value = ''
    }
}
const copied = ref(false)
async function copy(text: string) {
    try {
        await navigator.clipboard.writeText(text)
        copied.value = true
        setTimeout(() => (copied.value = false), 2000)
    } catch {
        // Clipboard blocked: the link is selectable on the page
    }
}
</script>

<template>
    <div class="admin">
        <AdminHeader />
        <main class="wrap">
            <div class="head">
                <h1>Applications</h1>
                <p class="muted">From the enquiry chat on slatecms.co.uk (and the Get started form). Create the account and site, build it (open it from here; you can edit any site), then send their login link. Their 14-day trial starts when the link is sent.</p>
            </div>

            <div class="seg" role="group" aria-label="Show">
                <button v-for="f in FILTERS" :key="f.key" type="button" :class="{ on: filter === f.key }" :aria-pressed="filter === f.key" @click="filter = f.key">{{ f.label }} <small>{{ count(f.key) }}</small></button>
            </div>

            <div v-if="shown.length" class="split">
                <ul class="list panel">
                    <li v-for="a in shown" :key="a.id">
                        <button type="button" :class="{ on: a.id === openId }" @click="openId = a.id">
                            <b>{{ a.business }}</b>
                            <span>{{ a.name }}<template v-if="a.answers.town"> · {{ a.answers.town }}</template><template v-else-if="fromChat(a)"> · enquiry</template></span>
                            <small>{{ when(a.createdAt) }} · {{ a.source }}</small>
                        </button>
                    </li>
                </ul>

                <article v-if="open" class="panel detail">
                    <header>
                        <div>
                            <h2>{{ open.business }}</h2>
                            <p class="muted">{{ subtitle(open) }} · {{ fromChat(open) ? 'sent' : 'applied' }} {{ when(open.createdAt) }}</p>
                        </div>
                        <span class="pill" :class="open.status">{{ FILTERS.find(f => f.key === open!.status)?.label }}</span>
                    </header>

                    <dl class="facts">
                        <div><dt>Contact</dt><dd>{{ open.name }}<br><a :href="`mailto:${open.email}`">{{ open.email }}</a><template v-if="open.answers.phone"><br><a :href="`tel:${open.answers.phone}`">{{ open.answers.phone }}</a></template></dd></div>
                        <div v-if="demoOf(open)"><dt>Liked</dt><dd><a v-if="demoOf(open)!.url" :href="demoOf(open)!.url" target="_blank" rel="noopener">{{ demoOf(open)!.name }} demo</a><template v-else>{{ demoOf(open)!.name }} demo (no longer on the front page)</template></dd></div>
                        <div v-if="open.answers.need"><dt>What they need</dt><dd>{{ open.answers.need }}</dd></div>
                        <div v-if="open.answers.about"><dt>What they do</dt><dd class="pre">{{ open.answers.about }}</dd></div>
                        <div v-if="open.answers.pageCount"><dt>Pages</dt><dd>{{ open.answers.pageCount }}</dd></div>
                        <div v-if="open.answers.budget"><dt>Budget</dt><dd>{{ open.answers.budget }}</dd></div>
                        <div v-if="open.answers.timing"><dt>When</dt><dd>{{ open.answers.timing }}</dd></div>
                        <div v-if="open.answers.website"><dt>Current website</dt><dd>{{ open.answers.website }}</dd></div>
                        <div v-if="open.answers.pages.length"><dt>Pages</dt><dd>{{ open.answers.pages.join(', ') }}</dd></div>
                        <div v-if="!fromChat(open)"><dt>Domain</dt><dd>{{ APPLICATION_DOMAIN_LABELS[open.answers.domain] }}<template v-if="open.answers.domainName">: {{ open.answers.domainName }}</template></dd></div>
                        <div v-if="!fromChat(open)"><dt>Plan</dt><dd>{{ PLAN(open.answers.plan) }}</dd></div>
                        <div v-if="!fromChat(open)"><dt>Look</dt><dd class="look">
                            <template v-if="open.answers.palette && open.answers.palette !== 'unsure'">
                                <span v-for="k in (['primary', 'accent', 'dark', 'soft'] as const)" :key="k" class="sw" :style="{ background: lookOf(open)[k] }" :title="`${k} ${lookOf(open)[k]}`" />
                                <span>{{ open.answers.palette === 'custom' ? 'Their own' : open.answers.palette }} · {{ lookOf(open).headingFont }} / {{ lookOf(open).bodyFont }} · {{ lookOf(open).corners }} buttons</span>
                                <small class="muted">Applied when you create the site</small>
                            </template>
                            <template v-else>Not sure yet</template>
                        </dd></div>
                        <div v-if="open.hasLogo"><dt>Logo</dt><dd><a :href="`/api/admin/applications/${open.id}/logo`" target="_blank" rel="noopener" class="logo-prev"><img :src="`/api/admin/applications/${open.id}/logo`" alt="Their logo"></a><small class="muted">Added to their site’s media and set as the logo when you create it</small></dd></div>
                        <div v-if="open.answers.colours"><dt>Colours they’d like</dt><dd>{{ open.answers.colours }}</dd></div>
                        <div v-else-if="open.answers.logo === 'no'"><dt>Logo</dt><dd>Doesn’t have one yet</dd></div>
                        <div v-if="open.answers.extra"><dt>Anything else</dt><dd class="pre">{{ open.answers.extra }}</dd></div>
                        <div><dt>Came from</dt><dd>{{ open.source }}<template v-if="open.landing">, first saw {{ open.landing }}</template></dd></div>
                    </dl>

                    <div class="field">
                        <label for="ap-note">Your notes <span class="muted">(only you see these)</span></label>
                        <textarea id="ap-note" v-model="note" class="inp" rows="3" maxlength="2000" @blur="note !== (open.adminNote ?? '') && act('note')" />
                    </div>

                    <p v-if="error" class="error-box" role="alert">{{ error }}</p>

                    <div v-if="link && link.id === open.id" class="linkbox" role="status">
                        <b>{{ link.emailed ? `Login link emailed to ${open.email}.` : 'The email didn’t send. Send them this link yourself:' }}</b>
                        <span class="url">{{ link.url }}</span>
                        <button type="button" class="btn btn-ghost btn-sm" @click="copy(link.url)">{{ copied ? 'Copied' : 'Copy link' }}</button>
                        <small class="muted">Works once, for 7 days.</small>
                    </div>

                    <fieldset v-if="open.status === 'new'" class="start">
                        <legend>Sections in their menu</legend>
                        <div class="start-opts">
                            <label v-for="s in OPTIONAL_SECTIONS" :key="s.key" class="start-opt">
                                <input type="checkbox" :checked="!startHidden.includes(s.key)" @change="toggleStart(s.key)"> {{ s.label }}
                            </label>
                        </div>
                        <small class="muted"><template v-if="open.answers.sector !== 'other'">Ticked to suit a {{ KIND(open).toLowerCase() }}. </template>They can show the others again in Settings.</small>
                    </fieldset>

                    <div class="actions">
                        <template v-if="open.status === 'new'">
                            <p v-if="demoOf(open)" class="muted small demo-note">Their site starts from the {{ demoOf(open)!.name }} demo’s design: its colours, fonts, header, footer and section styles, with their own pages and words.</p>
                            <button class="btn btn-dark" type="button" :disabled="!!busy" @click="act('create')">{{ busy === 'create' ? 'Creating…' : 'Create account and site' }}</button>
                            <button v-if="!confirmDecline" class="btn btn-plain" type="button" @click="confirmDecline = true">Decline</button>
                            <span v-else class="confirm">Decline {{ open.business }}? They aren’t emailed.
                                <button class="btn btn-plain btn-sm danger" type="button" :disabled="!!busy" @click="act('decline')">Yes, decline</button>
                                <button class="btn btn-plain btn-sm" type="button" @click="confirmDecline = false">Keep it</button>
                            </span>
                        </template>
                        <template v-else-if="open.status === 'approved' || open.status === 'invited'">
                            <NuxtLink v-if="open.siteId" class="btn btn-ghost" :to="`/sites/${open.siteId}`">Open their site to build it</NuxtLink>
                            <button class="btn btn-dark" type="button" :disabled="!!busy" @click="act('invite')">{{ busy === 'invite' ? 'Sending…' : open.status === 'invited' ? 'Send a new login link' : 'Send login link' }}</button>
                            <small v-if="open.status === 'invited' && open.invitedAt" class="muted">Last sent {{ when(open.invitedAt) }}{{ open.linkLive ? '' : ' · link used or expired' }}</small>
                        </template>
                        <template v-else>
                            <button class="btn btn-ghost" type="button" :disabled="!!busy" @click="act('reopen')">Reopen</button>
                        </template>
                        <span class="grow" />
                        <button v-if="!deleting" class="btn btn-plain btn-sm danger" type="button" @click="startDelete">Delete…</button>
                    </div>

                    <form v-if="deleting" class="delete-box" @submit.prevent="removeApp">
                        <b>Delete {{ open.business }}?</b>
                        <p>This permanently removes the application{{ open.hasLogo ? ' and the logo they uploaded' : '' }}. It can’t be undone.</p>
                        <label v-if="open.userId" class="check"><input v-model="delWithAccount" type="checkbox"> Also delete their account ({{ open.email }}) and site, with its pages and files</label>
                        <label for="del-confirm">Type <b>{{ open.business }}</b> to confirm</label>
                        <input id="del-confirm" v-model="delTyped" class="inp" type="text" autocomplete="off" spellcheck="false">
                        <span class="row">
                            <button class="btn btn-sm del" type="submit" :disabled="!delMatches || busy === 'delete'">{{ busy === 'delete' ? 'Deleting…' : 'Delete for good' }}</button>
                            <button class="btn btn-plain btn-sm" type="button" @click="deleting = false">Keep it</button>
                        </span>
                    </form>
                </article>
            </div>
            <p v-else class="panel empty">{{ filter === 'new' ? 'No new applications. They appear here, and you’re emailed, when someone fills in the “Get started” form.' : 'Nothing here.' }}</p>
        </main>
    </div>
</template>

<style scoped>
.start { border: 1px solid var(--line); border-radius: var(--radius-lg); display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 12px 16px 14px; }
.start legend { font-size: 14px; font-weight: 700; padding: 0 4px; }
.start-opts { display: flex; flex-wrap: wrap; gap: 6px 20px; }
.start-opt { align-items: center; display: flex; font-size: 15px; gap: 8px; min-height: 36px; }
.start-opt input { height: 18px; width: 18px; }
.admin { background: var(--paper); min-height: 100vh; }
.wrap { display: flex; flex-direction: column; gap: 20px; margin: 0 auto; max-width: 1200px; padding: 28px 40px 60px; }
/* Lines up with the logo in the top bar (.mk-wrap) */
@media (max-width: 600px) { .wrap { padding-left: 16px; padding-right: 16px; } }
h1 { font-size: 28px; margin: 0 0 4px; }
.muted { color: var(--text-muted); }
.head p { margin: 0; max-width: 80ch; }
.panel { background: var(--white); border-radius: var(--radius-lg); box-shadow: 0 0 0 1px var(--line); }
.seg { align-self: flex-start; background: var(--white); border-radius: var(--radius); box-shadow: inset 0 0 0 1px var(--line); display: flex; flex-wrap: wrap; padding: 3px; }
.seg button { background: none; border: 0; border-radius: 6px; color: var(--text-body); cursor: pointer; font: inherit; font-size: 14px; font-weight: 600; padding: 6px 12px; }
.seg button small { color: var(--text-muted); font-weight: 700; margin-left: 4px; }
.seg button.on { background: var(--quarry); color: var(--white); }
.seg button.on small { color: var(--lichen); }
.split { align-items: flex-start; display: grid; gap: 20px; grid-template-columns: 320px minmax(0, 1fr); }
.list { list-style: none; margin: 0; max-height: 75vh; overflow-y: auto; padding: 6px; }
.list button { background: none; border: 0; border-radius: 8px; color: inherit; cursor: pointer; display: flex; flex-direction: column; font: inherit; gap: 2px; padding: 10px 12px; text-align: left; width: 100%; }
.list button:hover { background: var(--mist); }
.list button.on { background: var(--mist); box-shadow: inset 3px 0 0 var(--quarry); }
.list span { color: var(--text-body); font-size: 14px; }
.list small { color: var(--text-muted); font-size: 12.5px; }
.detail { display: flex; flex-direction: column; gap: 18px; min-width: 0; padding: 22px 24px; }
.detail header { align-items: flex-start; display: flex; gap: 12px; justify-content: space-between; }
.detail h2 { font-size: 22px; margin: 0; }
.detail header p { margin: 2px 0 0; }
.facts { display: grid; gap: 10px 20px; grid-template-columns: 150px minmax(0, 1fr); margin: 0; }
.facts > div { display: contents; }
.facts dt { color: var(--text-muted); font-size: 13px; font-weight: 700; padding-top: 2px; }
.facts dd { margin: 0; overflow-wrap: anywhere; }
.facts a { color: var(--heather); }
.pre { white-space: pre-line; }
.look { align-items: center; display: flex; flex-wrap: wrap; gap: 6px 8px; }
.look small { flex-basis: 100%; }
.sw { border-radius: 50%; box-shadow: inset 0 0 0 1px rgb(0 0 0 / 12%); display: inline-block; height: 20px; width: 20px; }
.logo-prev { align-items: center; background: repeating-conic-gradient(#eef0f3 0% 25%, #fff 0% 50%) 50% / 14px 14px; border-radius: 8px; box-shadow: inset 0 0 0 1px var(--line); display: inline-flex; height: 72px; justify-content: center; margin-bottom: 4px; width: 140px; }
.logo-prev img { max-height: 56px; max-width: 120px; object-fit: contain; }
.field { display: flex; flex-direction: column; gap: 6px; }
.field label { font-size: 14px; font-weight: 600; }
.actions { align-items: center; border-top: 1px solid var(--line-soft); display: flex; flex-wrap: wrap; gap: 10px; padding-top: 16px; }
.demo-note { flex-basis: 100%; margin: 0; }
.grow { flex: 1; }
.delete-box { background: #fbeceb; border-radius: 10px; display: flex; flex-direction: column; gap: 10px; padding: 16px 18px; }
.delete-box b { color: #8f1d17; }
.delete-box p { margin: 0; }
.delete-box .check { align-items: flex-start; display: flex; gap: 8px; }
.delete-box .inp { background: var(--white); max-width: 360px; }
.delete-box .row { display: flex; gap: 8px; }
.btn.del { background: #b3261e; color: #fff; }
.btn.del:disabled { opacity: .45; }
.confirm { align-items: center; display: inline-flex; flex-wrap: wrap; font-size: 14px; gap: 8px; }
.linkbox { background: var(--mist); border-radius: 10px; display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; }
.linkbox .btn { align-self: flex-start; }
.url { font-family: ui-monospace, Menlo, monospace; font-size: 13px; overflow-wrap: anywhere; user-select: all; }
.pill { background: var(--mist); border-radius: 999px; flex: none; font-size: 12px; font-weight: 700; padding: 3px 10px; }
.pill.new { background: #fdf2dc; color: #8a5a00; }
.pill.approved { background: #e8e6f3; color: var(--heather); }
.pill.invited { background: #e3f1e6; color: #1d6b34; }
.pill.declined { background: #fbeceb; color: var(--danger); }
.empty { padding: 24px; }
@media (max-width: 860px) {
    .split { grid-template-columns: 1fr; }
    .list { max-height: none; }
    .facts { grid-template-columns: 1fr; }
    .facts dt { padding-top: 6px; }
}
</style>
