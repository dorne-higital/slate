<script setup lang="ts">
const { me, signOut } = useMe()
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
const { data: errors } = useAsyncData('admin-error-count', () => $fetch<{ n: number }>('/api/admin/errors/count').then(r => r.n).catch(() => 0), { server: false, lazy: true })
</script>

<template>
    <header class="top">
        <NuxtLink to="/" aria-label="Slate home" class="home-link"><BrandMark :size="22" /></NuxtLink>
        <span class="tag">Platform admin</span>
        <nav aria-label="Admin" class="nav">
            <NuxtLink to="/admin" class="nav-link" exact-active-class="on">Dashboard</NuxtLink>
            <NuxtLink to="/admin/applications" class="nav-link" active-class="on">Applications<span v-if="applying" class="badge">{{ applying }}</span></NuxtLink>
            <NuxtLink to="/admin/marketing" class="nav-link" active-class="on">Marketing</NuxtLink>
            <NuxtLink to="/admin/billing" class="nav-link" active-class="on">Billing</NuxtLink>
            <NuxtLink to="/admin/errors" class="nav-link" active-class="on">Errors<span v-if="errors" class="badge">{{ errors }}</span></NuxtLink>
            <NuxtLink to="/admin/domains" class="nav-link" active-class="on">Domains</NuxtLink>
            <NuxtLink to="/admin/backups" class="nav-link" active-class="on">Backups</NuxtLink>
            <NuxtLink to="/admin/support" class="nav-link" active-class="on">Support<span v-if="waiting" class="badge">{{ waiting }}</span></NuxtLink>
        </nav>
        <span class="spacer" />
        <span class="who">{{ me?.name }}</span>
        <button type="button" class="btn btn-ghost btn-sm" @click="signOut">Log out</button>
    </header>
</template>

<style scoped>
.top { align-items: center; background: var(--white); border-bottom: 1px solid var(--line); display: flex; flex-wrap: wrap; gap: 14px; padding: 12px 24px; }
.home-link { text-decoration: none; }
.tag { background: var(--lichen); border-radius: 999px; color: var(--quarry); font-size: 12px; font-weight: 700; padding: 3px 10px; }
.nav { display: flex; gap: 4px; margin-left: 12px; }
.nav-link { align-items: center; border-radius: var(--radius); color: var(--text-body); display: inline-flex; font-size: 14px; font-weight: 600; gap: 6px; padding: 7px 12px; text-decoration: none; }
.nav-link:hover { background: var(--mist); }
.nav-link.on { background: var(--mist); color: var(--quarry); }
.badge { background: var(--danger); border-radius: 999px; color: var(--white); font-size: 11px; font-weight: 800; min-width: 18px; padding: 1px 6px; text-align: center; }
.spacer { flex: 1; }
@media (max-width: 640px) {
    .top { padding: 10px 16px; }
    .nav { margin-left: 0; order: 3; overflow-x: auto; scrollbar-width: none; width: 100%; }
    .nav-link { flex: none; }
    .who { display: none; }
}
.who { color: var(--text-muted); font-size: 14px; }
</style>
