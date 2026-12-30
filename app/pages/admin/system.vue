<script setup lang="ts">
// Admin › System › Health: every health check written out, Dan's reminders, what Slate's outside services cost this
// month, and where hello@ mail goes. Errors, Backups and Domains are the other tabs. Platform admins only
definePageMeta({ middleware: 'auth' })
const { me } = useMe()
if (me.value && !me.value.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
useHead({ title: 'Health · Slate admin' })
</script>

<template>
    <div class="admin">
        <AdminHeader />
        <main class="wrap">
            <div class="head">
                <h1>Health</h1>
                <p class="muted">Whether Slate and the services it runs on are working, and what they cost this month.</p>
            </div>
            <AdminHealthLine full />
            <AdminReminders />
            <section aria-labelledby="costs-h">
                <h2 id="costs-h">Running costs</h2>
                <AdminCosts />
            </section>
            <AdminSlateEmail />
        </main>
    </div>
</template>

<style scoped>
.admin { background: var(--paper); min-height: 100vh; }
.wrap { display: flex; flex-direction: column; gap: 20px; margin: 0 auto; max-width: 1200px; padding: 28px 40px 56px; }
@media (max-width: 600px) { .wrap { padding-left: 16px; padding-right: 16px; } }
.head p { margin: 6px 0 0; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
h2 { font-size: 18px; margin: 0; }
</style>
