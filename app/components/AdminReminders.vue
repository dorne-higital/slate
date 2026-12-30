<script setup lang="ts">
// Admin › System › Health: every reminder, the ones showing now and the ones waiting for their date, to add, change,
// mark done or delete. The due ones also show in Today's Needs you
interface Lists { due: Reminder[], upcoming: Reminder[] }
const { data, error: loadError, refresh } = useAsyncData('admin-reminders', () => $fetch<Lists>('/api/admin/reminders'), { server: false, lazy: true })
const adding = ref(false)
const editing = ref('')
const busy = ref('')
const error = ref('')

function saved(lists: Lists) {
    data.value = lists
    adding.value = false
    editing.value = ''
}
async function remove(r: Reminder) {
    busy.value = r.id
    error.value = ''
    try {
        data.value = await $fetch<Lists>(`/api/admin/reminders/${r.id}`, { method: 'DELETE' })
    } catch {
        error.value = 'Couldn’t change that reminder. Try again in a minute.'
    } finally {
        busy.value = ''
    }
}
const when = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const rows = computed(() => [
    ...(data.value?.due ?? []).map(r => ({ r, due: true })),
    ...(data.value?.upcoming ?? []).map(r => ({ r, due: false }))
])
</script>

<template>
    <section class="panel rem" aria-labelledby="rem-h">
        <div class="top">
            <h2 id="rem-h">Reminders</h2>
            <button v-if="!adding" type="button" class="btn btn-ghost btn-sm" @click="adding = true">Add a reminder</button>
        </div>
        <p class="muted small">Notes for yourself. Each one waits until its date, then shows in Today’s Needs you until you mark it done.</p>
        <AdminReminderForm v-if="adding" @saved="saved" @cancel="adding = false" />
        <p v-if="loadError" class="muted">Couldn’t load reminders. <button type="button" class="linkish" @click="refresh()">Try again</button></p>
        <ul v-else-if="rows.length" class="list">
            <li v-for="{ r, due } in rows" :key="r.id">
                <AdminReminderForm v-if="editing === r.id" :reminder="r" @saved="saved" @cancel="editing = ''" />
                <template v-else>
                    <div class="what">
                        <NuxtLink v-if="r.link" :to="r.link" :external="!r.link.startsWith('/')" :target="r.link.startsWith('/') ? undefined : '_blank'"><b>{{ r.text }}</b></NuxtLink>
                        <b v-else>{{ r.text }}</b>
                        <span class="muted small">{{ due ? `Showing since ${when(r.showFrom)}` : `Shows from ${when(r.showFrom)}` }}</span>
                    </div>
                    <div class="btns">
                        <button type="button" class="btn btn-plain btn-sm" @click="editing = r.id">Change</button>
                        <button type="button" class="btn btn-ghost btn-sm" :disabled="busy === r.id" @click="remove(r)">{{ due ? 'Done' : 'Delete' }}</button>
                    </div>
                </template>
            </li>
        </ul>
        <p v-else-if="data && !adding" class="muted">No reminders.</p>
        <p v-if="error" class="error-box">{{ error }}</p>
    </section>
</template>

<style scoped>
.rem { display: flex; flex-direction: column; gap: 12px; padding: 18px 20px; }
.top { align-items: center; display: flex; gap: 12px; justify-content: space-between; }
.rem h2 { font-size: 18px; margin: 0; }
.rem p { margin: 0; }
.list { display: flex; flex-direction: column; list-style: none; margin: 0; padding: 0; }
.list li { align-items: center; border-top: 1px solid var(--line-soft); display: flex; flex-wrap: wrap; gap: 8px 16px; justify-content: space-between; padding: 10px 0; }
.what { display: flex; flex: 1 1 320px; flex-direction: column; gap: 2px; min-width: 0; overflow-wrap: anywhere; }
.what a { color: var(--quarry); }
.btns { display: flex; gap: 8px; }
.small { font-size: 13px; }
.linkish { background: none; border: 0; color: var(--heather); cursor: pointer; font: inherit; font-weight: 600; padding: 0; text-decoration: underline; }
</style>
