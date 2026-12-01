<script setup lang="ts">
// Admin dashboard: is mail to hello@slatecms.co.uk reaching Dan, and where does it go? Admins can change the inbox here.
interface Status { to: string, ready: boolean, receiving: boolean, forwarding: boolean, confirmed: boolean }
const { data, refresh } = useAsyncData('admin-slate-email', () => $fetch<Status>('/api/admin/slate-email'), { server: false, lazy: true })
const busy = ref(false)
const error = ref('')
const editing = ref(false)
const newTo = ref('')

async function call(method: 'POST' | 'PUT') {
    busy.value = true
    error.value = ''
    try {
        data.value = await $fetch<Status>('/api/admin/slate-email', method === 'PUT' ? { method, body: { to: newTo.value } } : { method })
        editing.value = false
    } catch (err) {
        error.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t change it. Try again in a minute.'
    } finally {
        busy.value = false
    }
}
function startEdit() {
    newTo.value = data.value?.to ?? ''
    error.value = ''
    editing.value = true
    nextTick(() => document.getElementById('slate-mail-to')?.focus())
}

const state = computed(() => {
    const s = data.value
    if (!s) return null
    if (!s.to) return { ok: false, text: 'Mail to hello@slatecms.co.uk bounces. Choose the inbox it should go to.' }
    if (s.forwarding && s.confirmed && s.receiving) return { ok: true, text: 'Everything sent to @slatecms.co.uk, including hello@, reaches' }
    if (s.forwarding && !s.confirmed) return { ok: false, text: 'Almost there: Cloudflare has emailed a confirmation link to' }
    return { ok: false, text: 'Mail to hello@slatecms.co.uk bounces at the moment. It should go to', action: true }
})
</script>

<template>
    <section v-if="state" class="mail" :class="{ ok: state.ok }">
        <div class="text">
            <h2>hello@slatecms.co.uk</h2>
            <p v-if="!editing">{{ state.text }}<template v-if="data?.to">{{ ' ' }}<b>{{ data.to }}</b>.</template><template v-if="data?.forwarding && !data.confirmed"> Press it, then check again.</template></p>
            <form v-else class="edit" @submit.prevent="call('PUT')">
                <label for="slate-mail-to">Send everything to</label>
                <input id="slate-mail-to" v-model="newTo" class="inp" type="email" autocomplete="email" placeholder="you@example.com" required>
                <button class="btn btn-dark btn-sm" type="submit" :disabled="busy || !newTo">{{ busy ? 'Saving…' : 'Save' }}</button>
                <button class="btn btn-plain btn-sm" type="button" @click="editing = false">Cancel</button>
                <small class="muted">Cloudflare emails the new inbox once to confirm it.</small>
            </form>
            <p v-if="error" class="error-box">{{ error }}</p>
        </div>
        <div v-if="!editing" class="btns">
            <button v-if="state.action" class="btn btn-dark btn-sm" type="button" :disabled="busy" @click="call('POST')">{{ busy ? 'Setting up…' : 'Send it there' }}</button>
            <button v-if="!state.ok && data?.to" class="btn btn-ghost btn-sm" type="button" @click="() => refresh()">Check again</button>
            <button class="btn btn-plain btn-sm" type="button" @click="startEdit">{{ data?.to ? 'Change' : 'Choose an inbox' }}</button>
        </div>
    </section>
</template>

<style scoped>
.mail { align-items: center; background: var(--white); border-left: 4px solid var(--danger); border-radius: var(--radius-lg); box-shadow: 0 0 0 1px var(--line); display: flex; flex-wrap: wrap; gap: 12px 20px; justify-content: space-between; padding: 16px 20px; }
.mail.ok { border-left-color: #2e8b4a; }
.text { display: flex; flex: 1 1 380px; flex-direction: column; gap: 6px; min-width: 0; }
.mail h2 { font-size: 15px; margin: 0; }
.mail p { margin: 0; overflow-wrap: anywhere; }
.btns { display: flex; flex-wrap: wrap; gap: 8px; }
.edit { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.edit label { font-size: 14px; font-weight: 600; }
.edit .inp { flex: 1 1 240px; height: 36px; }
.edit small { flex-basis: 100%; }
.muted { color: var(--text-muted); }
</style>
