<script setup lang="ts">
const props = defineProps<{ siteId: string }>()
const route = useRoute()
const { me, signOut } = useMe()

interface NavItem { key: string, label: string, icon: string, to?: string, /** Outside the site's CMS: opens in a new tab */ external?: boolean }

// Items without `to` are in the design but not built yet; they show as "soon".
const groups: { title: string, items: NavItem[] }[] = [
    { title: '', items: [
        { key: 'overview', label: 'Overview', icon: 'M3 8l6-5 6 5v7H3z', to: '' }
    ] },
    { title: 'Content', items: [
        { key: 'pages', label: 'Pages', icon: 'M4 2h7l3 3v11H4z', to: '/pages' },
        { key: 'blog', label: 'Blog', icon: 'M3 4h12M3 9h12M3 14h7', to: '/blog' },
        { key: 'projects', label: 'Projects', icon: 'M2 4h6v5H2zM10 4h6v5h-6zM2 11h6v4H2zM10 11h6v4h-6z', to: '/projects' },
        { key: 'events', label: 'Events', icon: 'M2 4h14v11H2zM2 8h14M6 2v4M12 2v4', to: '/events' },
        { key: 'customers', label: 'Customers', icon: 'M9 8.5a3 3 0 1 0 0-6a3 3 0 1 0 0 6M3 16c0-3 2.7-5 6-5s6 2 6 5', to: '/customers' },
        { key: 'forms', label: 'Forms', icon: 'M2 4h14v10H2zM2 4l7 6 7-6', to: '/forms' },
        { key: 'media', label: 'Media', icon: 'M2 3h14v12H2zM2 12l4-4 4 4 2-2 4 4', to: '/media' },
        { key: 'food', label: 'Food & drink', icon: 'M5 2v5a2 2 0 0 0 4 0V2M7 2v14M13 2c-1.5 1-2 3-2 5s1 3 2 3v6', to: '/food' },
        { key: 'menus', label: 'Menus', icon: 'M3 5h12M3 9h12M3 13h12', to: '/menus' }
    ] },
    { title: 'Design', items: [
        { key: 'theme', label: 'Theme', icon: 'M9 2.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M9 2.5v13', to: '/theme' },
        { key: 'layout', label: 'Layout', icon: 'M2 3h14v3H2zM2 8h5v7H2zM9 8h7v7H9z', to: '/layout' },
        { key: 'blocks', label: 'Blocks', icon: 'M2 2h6v6H2zM10 2h6v6h-6zM2 10h6v6H2zM10 10h6v6h-6z', to: '/blocks' },
        { key: 'emails', label: 'Emails', icon: 'M2 9l14-6-5 13-3-5zM8 11l8-8', to: '/emails' }
    ] },
    { title: 'Site', items: [
        { key: 'seo', label: 'SEO', icon: 'M8 3a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 12l4 4', to: '/seo' },
        { key: 'domains', label: 'Domains', icon: 'M9 2.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M2.5 9h13M9 2.5c-3 3.5-3 9.5 0 13M9 2.5c3 3.5 3 9.5 0 13', to: '/domains' },
        { key: 'integrations', label: 'Integrations', icon: 'M7 3v4M11 3v4M5 7h8v3a4 4 0 0 1-8 0zM9 14v2', to: '/integrations' },
        { key: 'people', label: 'People', icon: 'M6.5 8a2.5 2.5 0 1 0 0-5a2.5 2.5 0 1 0 0 5M2 15c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4M12 8a2 2 0 1 0 0-4M13 11c1.8.3 3 1.6 3 4', to: '/people' },
        { key: 'settings', label: 'Settings', icon: 'M9 6.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M9 2v2M9 14v2M2 9h2M14 9h2M4 4l1.5 1.5M12.5 12.5L14 14M4 14l1.5-1.5M12.5 5.5L14 4', to: '/settings' },
        { key: 'billing', label: 'Billing', icon: 'M2 4h14v10H2zM2 8h14', to: '/billing' },
        { key: 'support', label: 'Support', icon: 'M9 2.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M7 7a2 2 0 1 1 2.8 1.8c-.5.3-.8.7-.8 1.2M9 12.5v.1', to: '/support' },
        { key: 'help', label: 'Help', icon: 'M3 3h5a2 2 0 0 1 2 2v10a2 2 0 0 0-2-2H3zM15 3h-5a2 2 0 0 0-2 2v10a2 2 0 0 1 2-2h5z', to: '/help', external: true }
    ] }
]

const base = computed(() => `/sites/${props.siteId}`)

// Unread form replies, refreshed as you move around the CMS
const { data: recent, refresh: refreshRecent } = useAsyncData(
    () => `recent-${props.siteId}`,
    () => $fetch<{ unread: number }>(`/api/sites/${props.siteId}/replies/recent`).catch(() => ({ unread: 0 })),
    { server: false }
)
// Slate support replies nobody on this site has read yet
const { data: support, refresh: refreshSupport } = useAsyncData(
    () => `support-unread-${props.siteId}`,
    () => $fetch<{ unread: number }>(`/api/sites/${props.siteId}/support/unread`).catch(() => ({ unread: 0 })),
    { server: false }
)
watch(() => route.fullPath, () => {
    refreshRecent()
    refreshSupport()
})
const badge = (key: string) => {
    if (key === 'forms' && recent.value?.unread) return `${recent.value.unread} new`
    if (key === 'support' && support.value?.unread) return `${support.value.unread} ${support.value.unread === 1 ? 'reply' : 'replies'}`
    return ''
}
const site = computed(() => me.value?.sites.find(s => s.id === props.siteId))
// Optional sections this site has tucked away (shown again from Settings)
// Customers only shows once the site has customer accounts on
const hidden = computed(() => [...(site.value?.hiddenSections ?? []), ...(site.value?.customers ? [] : ['customers'])])
const initials = computed(() => (me.value?.name ?? '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase())

// Phones: the menu is a full-screen sheet behind a burger button, like the marketing site
const open = ref(false)
function setOpen(v: boolean) {
    open.value = v
    // The page behind shouldn't scroll while the menu covers it
    if (import.meta.client) document.documentElement.style.overflow = v ? 'hidden' : ''
}
watch(() => route.fullPath, () => setOpen(false))
const unread = computed(() => !!(recent.value?.unread || support.value?.unread))
function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape' && open.value) setOpen(false)
}
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
    document.removeEventListener('keydown', onKey)
    document.documentElement.style.overflow = ''
})

function isActive(item: NavItem) {
    if (item.to === undefined || item.external) return false
    const target = base.value + item.to
    return item.to === '' ? route.path === target : route.path.startsWith(target)
}
</script>

<template>
    <aside class="sidebar">
        <!-- Phones only: a slim bar instead of the whole menu -->
        <div class="mbar">
            <NuxtLink to="/" class="mlogo" aria-label="Slate home"><BrandMark :size="19" /></NuxtLink>
            <span class="mname">{{ site?.name ?? 'Your site' }}</span>
            <button type="button" class="burger-btn" aria-label="Menu" :aria-expanded="open" aria-controls="cms-menu" @click="setOpen(true)">
                <span class="burger" aria-hidden="true"><i /><i /><i /></span>
                <span v-if="unread" class="dot" aria-hidden="true" />
            </button>
        </div>

        <div id="cms-menu" class="drawer" :class="{ open }" :role="open ? 'dialog' : undefined" :aria-modal="open ? 'true' : undefined" :aria-label="open ? 'Menu' : undefined">
        <div class="sheet-top">
            <NuxtLink to="/" aria-label="Slate home"><BrandMark :size="19" /></NuxtLink>
            <button type="button" class="close" aria-label="Close menu" @click="setOpen(false)"><span aria-hidden="true" /></button>
        </div>
        <NuxtLink to="/" class="logo" aria-label="Slate home">
            <BrandMark :size="19" />
        </NuxtLink>

        <NuxtLink :to="me?.isPlatformAdmin ? '/admin' : '/sites'" class="site-switch" :aria-label="`${site?.name}. Go to ${me?.isPlatformAdmin ? 'all sites' : 'your sites'}`">
            <span class="site-badge" aria-hidden="true">{{ site?.name?.[0] ?? '·' }}</span>
            <span class="site-text">
                <b>{{ site?.name ?? 'Your site' }}</b>
                <span v-if="site">{{ site.customDomain ?? site.slug }}</span>
            </span>
            <span class="all">{{ me?.isPlatformAdmin ? 'All sites' : 'Switch' }}</span>
        </NuxtLink>

        <nav aria-label="Site">
            <template v-for="group in groups" :key="group.title">
                <div v-if="group.title" class="grp">{{ group.title }}</div>
                <template v-for="item in group.items.filter(i => !hidden.includes(i.key))" :key="item.key">
                    <NuxtLink
                        v-if="item.to !== undefined"
                        :to="item.external ? item.to : base + item.to"
                        :target="item.external ? '_blank' : undefined"
                        class="nv"
                        :class="{ on: isActive(item) }"
                        :aria-current="isActive(item) ? 'page' : undefined"
                    >
                        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path :d="item.icon" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
                        <span>{{ item.label }}</span>
                        <small v-if="badge(item.key)" class="badge">{{ badge(item.key) }}</small>
                    </NuxtLink>
                    <span v-else class="nv soon" aria-disabled="true">
                        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path :d="item.icon" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
                        <span>{{ item.label }}</span>
                        <small>soon</small>
                    </span>
                </template>
            </template>
        </nav>

        <div class="me">
            <span class="avatar" aria-hidden="true">{{ initials }}</span>
            <span class="me-text">
                <NuxtLink to="/account" class="me-name">{{ me?.name }}</NuxtLink>
                <span class="me-links"><NuxtLink to="/account" class="link">Your account</NuxtLink> · <button type="button" class="link" @click="signOut">Log out</button></span>
            </span>
        </div>
        </div>
    </aside>
</template>

<style scoped>
/* Desktop: exactly the height of the window and held in place while the page scrolls, so the account sits at
   the bottom of the screen just below Help. If the window is too short for the menu, the menu scrolls on its own. */
.sidebar {
    align-self: start;
    background: var(--mist);
    display: flex;
    flex-direction: column;
    gap: 2px;
    height: 100vh;
    height: 100dvh;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 16px 12px;
    position: sticky;
    scrollbar-width: thin;
    top: 0;
}

.logo { padding: 6px 12px 16px; text-decoration: none; }

.site-switch {
    align-items: center;
    background: var(--white);
    border-radius: var(--radius-lg);
    box-shadow: 0 0 0 1px #d4d8df;
    display: flex;
    gap: 10px;
    margin-bottom: 8px;
    padding: 10px;
}

.site-switch { color: var(--quarry); text-decoration: none; }
.site-switch .all { color: var(--text-muted); flex: none; font-size: 12px; font-weight: 600; }
.site-badge {
    align-items: center;
    background: #2f5d50;
    border-radius: var(--radius);
    color: var(--white);
    display: flex;
    flex: none;
    font-weight: 800;
    height: 34px;
    justify-content: center;
    width: 34px;
}

.site-text { display: flex; flex-direction: column; min-width: 0; }
.site-text b { font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.site-text span { color: var(--text-muted); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

nav { display: flex; flex-direction: column; gap: 2px; }
.grp { color: var(--text-muted); font-size: 13px; font-weight: 600; padding: 18px 12px 6px; }

.nv {
    align-items: center;
    border-radius: var(--radius);
    color: var(--quarry);
    display: flex;
    font-size: 15px;
    font-weight: 500;
    gap: 12px;
    min-height: 40px;
    padding: 0 12px;
    text-decoration: none;
}

.nv span { flex: 1; }
.nv:hover { background: #d9dde4; color: var(--quarry); }
.nv.on, .nv.on:hover { background: var(--quarry); color: var(--white); }
.nv.soon { color: #6b7284; cursor: default; }
.nv.soon:hover { background: transparent; }
.nv small { font-size: 12px; font-weight: 600; }
.nv .badge { background: var(--lichen); border-radius: 999px; color: var(--quarry); font-weight: 700; padding: 2px 8px; }

.me { align-items: center; display: flex; gap: 10px; margin-top: auto; padding: 24px 12px 12px; }

.avatar {
    align-items: center;
    background: var(--heather);
    border-radius: 50%;
    color: var(--white);
    display: flex;
    font-size: 13px;
    font-weight: 700;
    height: 32px;
    justify-content: center;
    width: 32px;
}

.me-text { display: flex; flex-direction: column; }
.me-text b { font-size: 14px; }

.link {
    background: none;
    border: 0;
    color: var(--text-muted);
    cursor: pointer;
    font: inherit;
    font-size: 13px;
    padding: 0;
    text-align: left;
    text-decoration: underline;
}
.me-name { color: var(--quarry); font-weight: 700; text-decoration: none; }
.me-links { font-size: 13px; }
.me-links .link { color: inherit; }

/* Shorter windows: a tighter menu, so everything down to the account fits without the menu scrolling */
@media (min-width: 861px) and (max-height: 1000px) {
    .sidebar { padding-bottom: 8px; padding-top: 10px; }
    .logo { padding-bottom: 10px; }
    .site-switch { margin-bottom: 4px; padding: 8px 10px; }
    .grp { padding-bottom: 4px; padding-top: 10px; }
    .nv { min-height: 34px; }
    .me { padding-bottom: 6px; padding-top: 10px; }
}

/* Desktop: the drawer is just the sidebar's contents */
.drawer { display: contents; }
.mbar, .sheet-top { display: none; }
@media (max-width: 860px) {
    .sidebar { background: var(--white); border-bottom: 1px solid var(--line-soft); height: auto; min-height: 0; overflow: visible; padding: 0; position: sticky; top: 0; z-index: 50; }
    .mbar { align-items: center; display: flex; gap: 12px; min-height: 60px; padding: 0 8px 0 16px; }
    .mlogo { display: flex; text-decoration: none; }
    .mname { flex: 1; font-size: 15px; font-weight: 700; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .burger-btn { align-items: center; background: none; border: 0; border-radius: 8px; color: var(--quarry); cursor: pointer; display: flex; height: 44px; justify-content: center; position: relative; width: 44px; }
    .burger { display: flex; flex-direction: column; gap: 4px; width: 20px; }
    .burger i { background: currentColor; border-radius: 2px; height: 2px; }
    .dot { background: var(--lichen); border: 2px solid var(--white); border-radius: 50%; height: 12px; position: absolute; right: 6px; top: 7px; width: 12px; }
    .drawer { display: none; }
    .drawer.open { animation: slide-in .28s cubic-bezier(.2, .8, .2, 1); background: var(--mist); display: flex; flex-direction: column; gap: 2px; inset: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0 12px calc(16px + env(safe-area-inset-bottom)); position: fixed; z-index: 100; }
    .sheet-top { align-items: center; display: flex; justify-content: space-between; margin: 0 -4px 8px; min-height: 60px; padding: 0 0 0 16px; }
    .drawer .logo { display: none; }
    .close { align-items: center; background: var(--white); border: 0; border-radius: 50%; cursor: pointer; display: flex; height: 44px; justify-content: center; position: relative; width: 44px; }
    .close span::before, .close span::after { background: var(--quarry); border-radius: 2px; content: ''; height: 2px; left: 12px; position: absolute; top: 21px; width: 20px; }
    .close span::before { transform: rotate(45deg); }
    .close span::after { transform: rotate(-45deg); }
    .drawer .nv { min-height: 44px; }
}
@keyframes slide-in { from { transform: translateX(100%); } to { transform: none; } }
@media (prefers-reduced-motion: reduce) { .drawer.open { animation: none; } }
</style>
