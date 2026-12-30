<script setup lang="ts">
// Admin: add or change a reminder (shared/utils/reminders.ts). Emits the new due and upcoming lists once saved
interface Lists { due: Reminder[], upcoming: Reminder[] }
const props = defineProps<{ reminder?: Reminder }>()
const emit = defineEmits<{ saved: [lists: Lists], cancel: [] }>()

const tomorrow = () => new Date(Date.now() + 86400000).toISOString().slice(0, 10)
const text = ref(props.reminder?.text ?? '')
const link = ref(props.reminder?.link ?? '')
const showFrom = ref(props.reminder?.showFrom ?? tomorrow())
const busy = ref(false)
const error = ref('')
const uid = useId()

async function save() {
    busy.value = true
    error.value = ''
    try {
        const body = { text: text.value, link: link.value, showFrom: showFrom.value }
        const lists = props.reminder
            ? await $fetch<Lists>(`/api/admin/reminders/${props.reminder.id}`, { method: 'PUT', body })
            : await $fetch<Lists>('/api/admin/reminders', { method: 'POST', body })
        emit('saved', lists)
    } catch (err) {
        error.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t save the reminder. Try again in a minute.'
    } finally {
        busy.value = false
    }
}
onMounted(() => document.getElementById(`${uid}-text`)?.focus())
</script>

<template>
    <form class="rform" @submit.prevent="save">
        <div class="field wide">
            <label :for="`${uid}-text`">Reminder</label>
            <textarea :id="`${uid}-text`" v-model="text" class="inp" rows="2" :maxlength="REMINDER_MAX_TEXT" required placeholder="What you need to do" />
        </div>
        <div class="field">
            <label :for="`${uid}-date`">Show it from</label>
            <input :id="`${uid}-date`" v-model="showFrom" class="inp" type="date" required>
        </div>
        <div class="field grow">
            <label :for="`${uid}-link`">Link <span class="muted">(optional)</span></label>
            <input :id="`${uid}-link`" v-model="link" class="inp" type="text" inputmode="url" placeholder="https://… or /admin/…">
        </div>
        <p v-if="error" class="error-box wide">{{ error }}</p>
        <div class="btns wide">
            <button class="btn btn-dark btn-sm" type="submit" :disabled="busy || !text.trim() || !showFrom">{{ busy ? 'Saving…' : reminder ? 'Save' : 'Add reminder' }}</button>
            <button class="btn btn-plain btn-sm" type="button" @click="emit('cancel')">Cancel</button>
        </div>
    </form>
</template>

<style scoped>
.rform { display: flex; flex-wrap: wrap; gap: 12px 16px; }
.field { display: flex; flex-direction: column; gap: 4px; }
.field label { font-size: 14px; font-weight: 600; }
.field.wide, .wide { flex-basis: 100%; }
.field.grow { flex: 1 1 260px; }
.inp { font: inherit; }
textarea.inp { resize: vertical; }
.btns { display: flex; gap: 8px; }
.muted { color: var(--text-muted); font-weight: 400; }
</style>
