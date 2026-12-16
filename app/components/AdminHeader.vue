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
const { data: errors } = useAsyncData('admin-error-count', () => $fetch<{ n: number }>('/api/admin/errors/count').then(r => r.n).catch(() => 0), { server: false, lazy: true })
</script>

<template>
    <SlateBar>
        <span class="tag">Admin</span>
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
        <button type="button" class="btn btn-ghost btn-sm out" @click="signOut">Log out</button>
    </SlateBar>
</template>

<style scoped>
.tag { background: var(--lichen); border-radius: 999px; color: var(--quarry); flex: none; font-size: 12px; font-weight: 700; margin-left: -12px; padding: 3px 10px; }
/* Narrow screens: the links scroll sideways rather than wrapping */
.nav { display: flex; flex: 1; gap: 2px; min-width: 0; overflow-x: auto; scrollbar-width: none; }
.nav-link { align-items: center; border-radius: var(--radius); color: var(--quarry); display: inline-flex; flex: none; font-size: 15px; font-weight: 600; gap: 6px; padding: 10px 11px; text-decoration: none; }
.nav-link:hover { background: var(--mist); }
.nav-link.on { background: var(--mist); }
.badge { background: var(--danger); border-radius: 999px; color: var(--white); font-size: 11px; font-weight: 800; min-width: 18px; padding: 1px 6px; text-align: center; }
.out { flex: none; margin-left: auto; }
@media (max-width: 760px) {
    /* The logo row keeps the full bar height; the links scroll on a row of their own */
    .out { margin-bottom: 19px; margin-top: 19px; }
    .nav { flex-basis: 100%; margin: 0 -11px; order: 3; padding-bottom: 8px; }
}
</style>
