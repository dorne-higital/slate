<script setup lang="ts">
const { signOut } = useMe()
// Tickets waiting on Slate, for the badge
const { data: waiting } = useAsyncData('admin-support-waiting', () => $fetch<unknown[]>('/api/admin/support', { query: { status: 'open' } }).then(r => r.length).catch(() => 0), { server: false, lazy: true })
// Kinds of server error in the last day
// New applications waiting, for the badge
const { data: applying } = useAsyncData('admin-applications-new', () => $fetch<{ status: string }[]>('/api/admin/applications').then(r => r.filter(a => a.status === 'new').length).catch(() => 0), { server: false, lazy: true })
// Your own visits to slatecms.co.uk shouldn't count in Marketing stats: this browser is now left out
onMounted(() => {
    try {
        localStorage.setItem('slate-no-track', '1')
    } catch {
        // Storage blocked
    }
})
// New reviews of Slate, for the badge
const { data: reviewing } = useAsyncData('admin-reviews-new', () => $fetch<{ status: string, changed: boolean }[]>('/api/admin/reviews').then(r => r.filter(x => x.status === 'new' || x.changed).length).catch(() => 0), { server: false, lazy: true })
const { data: errors } = useAsyncData('admin-error-count', () => $fetch<{ n: number }>('/api/admin/errors/count').then(r => r.n).catch(() => 0), { server: false, lazy: true })

// One list for both menus: the bar on a computer, the full-height menu on a phone
const links = computed(() => [
    { to: '/admin', label: 'Dashboard', exact: true },
    { to: '/admin/applications', label: 'Applications', badge: applying.value },
    { to: '/admin/reviews', label: 'Reviews', badge: reviewing.value },
    { to: '/admin/marketing', label: 'Marketing' },
    { to: '/admin/billing', label: 'Billing' },
    { to: '/admin/errors', label: 'Errors', badge: errors.value },
    { to: '/admin/domains', label: 'Domains' },
    { to: '/admin/backups', label: 'Backups' },
    { to: '/admin/support', label: 'Support', badge: waiting.value }
])

// Phone menu: opens over the whole page below the bar, and stops the page behind it scrolling
const open = ref(false)
const route = useRoute()
watch(() => route.fullPath, () => { open.value = false })
watch(open, o => {
    if (import.meta.client) document.documentElement.style.overflow = o ? 'hidden' : ''
})
function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') open.value = false
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKey)
    document.documentElement.style.overflow = ''
})
</script>

<template>
    <SlateBar :class="{ 'menu-open': open }">
        <span class="tag">Admin</span>
        <nav aria-label="Admin" class="nav">
            <NuxtLink v-for="l in links" :key="l.to" :to="l.to" class="nav-link" :active-class="l.exact ? '' : 'on'" :exact-active-class="l.exact ? 'on' : ''">{{ l.label }}<span v-if="l.badge" class="badge">{{ l.badge }}</span></NuxtLink>
        </nav>
        <button type="button" class="btn btn-ghost btn-sm out" @click="signOut">Log out</button>
        <button type="button" class="burger-btn" :aria-expanded="open" aria-controls="admin-menu" :aria-label="open ? 'Close menu' : 'Open menu'" @click="open = !open">
            <span class="burger" :class="{ x: open }" aria-hidden="true"><i /><i /><i /></span>
            <span v-if="!open && links.some(l => l.badge)" class="dot" aria-hidden="true" />
        </button>
        <div v-show="open" id="admin-menu" class="sheet">
            <nav aria-label="Admin" class="sheet-links">
                <NuxtLink v-for="l in links" :key="l.to" :to="l.to" class="sheet-link" :active-class="l.exact ? '' : 'on'" :exact-active-class="l.exact ? 'on' : ''">
                    <span>{{ l.label }}</span>
                    <span v-if="l.badge" class="badge">{{ l.badge }}</span>
                </NuxtLink>
            </nav>
            <div class="sheet-foot">
                <NuxtLink to="/sites" class="btn btn-ghost sheet-btn">Your sites</NuxtLink>
                <button type="button" class="btn btn-dark sheet-btn" @click="signOut">Log out</button>
            </div>
        </div>
    </SlateBar>
</template>

<style scoped>
.tag { background: var(--lichen); border-radius: 999px; color: var(--quarry); flex: none; font-size: 12px; font-weight: 700; margin-left: -12px; padding: 3px 10px; }
.nav { display: flex; flex: 1; gap: 2px; min-width: 0; }
.nav-link { align-items: center; border-radius: var(--radius); color: var(--quarry); display: inline-flex; flex: none; font-size: 15px; font-weight: 600; gap: 6px; padding: 10px 11px; text-decoration: none; }
.nav-link:hover { background: var(--mist); }
.nav-link.on { background: var(--mist); }
.badge { background: var(--danger); border-radius: 999px; color: var(--white); font-size: 11px; font-weight: 800; min-width: 18px; padding: 1px 6px; text-align: center; }
.out { flex: none; margin-left: auto; }
.burger-btn, .sheet { display: none; }

@media (max-width: 760px) {
    .nav, .out { display: none; }
    /* The bar's blur would trap the fixed menu inside it, so drop it while the menu is open */
    .menu-open { backdrop-filter: none; background: var(--paper); }
    .burger-btn { align-items: center; background: none; border: 0; border-radius: var(--radius); color: var(--quarry); cursor: pointer; display: flex; height: 44px; justify-content: center; margin-left: auto; margin-right: -10px; position: relative; width: 44px; }
    .burger-btn:focus-visible { outline: 3px solid var(--lichen-focus); }
    .burger { display: flex; flex-direction: column; gap: 5px; width: 22px; }
    .burger i { background: currentColor; border-radius: 2px; height: 2px; transition: transform .2s, opacity .2s; }
    .burger.x i:nth-child(1) { transform: translateY(7px) rotate(45deg); }
    .burger.x i:nth-child(2) { opacity: 0; }
    .burger.x i:nth-child(3) { transform: translateY(-7px) rotate(-45deg); }
    /* Something waiting (applications, errors, support): a red dot on the closed menu button */
    .dot { background: var(--danger); border: 2px solid var(--paper); border-radius: 50%; height: 11px; position: absolute; right: 7px; top: 8px; width: 11px; }
    .sheet { background: var(--paper); bottom: 0; display: flex; flex-direction: column; left: 0; position: fixed; right: 0; top: 73px; z-index: 60; }
    .sheet-links { display: flex; flex: 1; flex-direction: column; gap: 2px; overflow-y: auto; overscroll-behavior: contain; padding: 12px 8px; }
    .sheet-link { align-items: center; border-radius: 12px; color: var(--quarry); display: flex; font-size: 20px; font-weight: 700; justify-content: space-between; letter-spacing: -.01em; min-height: 56px; padding: 0 16px; text-decoration: none; }
    .sheet-link:active, .sheet-link.on { background: var(--mist); }
    .sheet-link .badge { font-size: 13px; min-width: 24px; padding: 2px 8px; }
    .sheet-foot { border-top: 1px solid var(--line-soft); display: flex; flex-direction: column; gap: 10px; padding: 16px 16px calc(16px + env(safe-area-inset-bottom)); }
    .sheet-btn { font-size: 16px; justify-content: center; min-height: 50px; width: 100%; }
}
</style>
