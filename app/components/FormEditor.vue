<script setup lang="ts">
// Edit a form's questions, button and thank-you message. Emits the saved form.
const props = defineProps<{ siteId: string, form: FormDefinition, canDelete: boolean }>()
const emit = defineEmits<{ saved: [FormDefinition], deleted: [], close: [] }>()

const draft = reactive(structuredClone(toRaw(props.form)))
const busy = ref<'save' | 'delete' | null>(null)
const error = ref('')
const confirmDelete = ref(false)

function addField() {
    draft.fields.push({ id: crypto.randomUUID(), label: '', kind: 'text', required: false })
}
function addStep() {
    draft.fields.push({ id: crypto.randomUUID(), label: '', kind: 'step', required: false })
}
// Question numbers skip step breaks; step numbers count from 2 (the first step needs no break)
const numberOf = (i: number) => draft.fields.slice(0, i + 1).filter(f => f.kind !== 'step').length
const stepOf = (i: number) => draft.fields.slice(0, i + 1).filter(f => f.kind === 'step').length + (draft.fields.slice(0, i).some(f => f.kind !== 'step') ? 1 : 0)
const stepCount = computed(() => formSteps(draft.fields).length)
function move(i: number, dir: -1 | 1) {
    moveInPlace(draft.fields, i, i + dir)
}
const dr = useDragReorder((from, to) => moveInPlace(draft.fields, from, to))
function optionsText(f: FormField) {
    return (f.options ?? []).join('\n')
}
function setOptions(f: FormField, text: string) {
    f.options = text.split('\n').map(s => s.trim()).filter(Boolean)
}

async function save() {
    busy.value = 'save'
    error.value = ''
    try {
        const saved = await $fetch<FormDefinition>(`/api/sites/${props.siteId}/forms/${props.form.id}`, { method: 'PUT', body: draft })
        emit('saved', saved)
    } catch (err) {
        error.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Couldn’t save the form. Please try again.'
    } finally {
        busy.value = null
    }
}

async function remove() {
    busy.value = 'delete'
    try {
        await $fetch(`/api/sites/${props.siteId}/forms/${props.form.id}`, { method: 'DELETE' })
        emit('deleted')
    } catch {
        error.value = 'Couldn’t delete the form. You may need to be a site admin.'
    } finally {
        busy.value = null
    }
}
</script>

<template>
    <section class="panel fe" aria-labelledby="fe-h">
        <div class="fe-head">
            <h2 id="fe-h">Edit form</h2>
            <button class="btn btn-plain" type="button" @click="emit('close')">Back to replies</button>
        </div>

        <p v-if="error" class="error-box" role="alert">{{ error }}</p>

        <div class="field"><label for="fe-name">Form name</label><input id="fe-name" v-model="draft.name" class="inp" type="text" maxlength="80"><span class="help">Only you see this. It’s how you pick the form on a page.</span></div>

        <div class="qs">
            <b class="qs-title">Questions</b>
            <p v-if="stepCount > 1" class="help">This form has {{ stepCount }} steps. Visitors see one step at a time, with Next and Back buttons.</p>
            <template v-for="(f, i) in draft.fields" :key="f.id">
            <div v-if="f.kind === 'step'" class="q step" data-drag-row :class="dr.rowClass(i)" @dragover="dr.overRow($event, i)" @drop.prevent="dr.drop">
                <div class="q-row">
                    <div class="field grow">
                        <label :for="`q-${f.id}`">Step {{ stepOf(i) }} starts here. Title (optional)</label>
                        <input :id="`q-${f.id}`" v-model="f.label" class="inp" type="text" maxlength="120" placeholder="e.g. About your project">
                    </div>
                </div>
                <div class="q-tools">
                    <span class="help">Questions below this line are on the next step.</span>
                    <span class="q-btns">
                        <DragGrip @dragstart="dr.start($event, i)" @dragend="dr.end" />
                        <button class="ib" type="button" :aria-label="`Move step break up`" :disabled="i === 0" @click="move(i, -1)">↑</button>
                        <button class="ib" type="button" :aria-label="`Move step break down`" :disabled="i === draft.fields.length - 1" @click="move(i, 1)">↓</button>
                        <button class="ib" type="button" :aria-label="`Remove step break`" @click="draft.fields.splice(i, 1)">✕</button>
                    </span>
                </div>
            </div>
            <div v-else class="q" data-drag-row :class="dr.rowClass(i)" @dragover="dr.overRow($event, i)" @drop.prevent="dr.drop">
                <div class="q-row">
                    <div class="field grow">
                        <label :for="`q-${f.id}`">Question {{ numberOf(i) }}</label>
                        <input :id="`q-${f.id}`" v-model="f.label" class="inp" type="text" maxlength="120" placeholder="e.g. Your name">
                    </div>
                    <div class="field">
                        <label :for="`k-${f.id}`">Answer type</label>
                        <select :id="`k-${f.id}`" v-model="f.kind" class="inp">
                            <option v-for="k in FIELD_KINDS" :key="k.kind" :value="k.kind">{{ k.name }}</option>
                        </select>
                    </div>
                </div>
                <div v-if="f.kind === 'select'" class="field">
                    <label :for="`o-${f.id}`">Choices, one per line</label>
                    <textarea :id="`o-${f.id}`" class="inp" rows="3" :value="optionsText(f)" @change="setOptions(f, ($event.target as HTMLTextAreaElement).value)" />
                </div>
                <label v-if="f.kind === 'date'" class="check"><input v-model="f.range" type="checkbox">Ask for an end date too, for stays or bookings over several days</label>
                <p v-if="f.kind === 'date'" class="help">Visitors pick from a calendar, from today onwards.<template v-if="f.range"> The end date is optional, for one-day bookings.</template></p>
                <p v-if="f.kind === 'files'" class="help">Visitors can attach up to 5 photos or PDFs, 10 MB each. They come with the reply email and stay with the reply in your inbox.</p>
                <details v-if="f.kind !== 'files' && f.kind !== 'date'" class="chat-q" :open="!!f.chatQuestion">
                    <summary>Wording in chat (optional)</summary>
                    <div class="field">
                        <label :for="`c-${f.id}`">How the chat asks this question</label>
                        <input :id="`c-${f.id}`" v-model="f.chatQuestion" class="inp" type="text" maxlength="200" :placeholder="f.label || 'e.g. What should I call you?'">
                        <span class="help">Used when a page shows this form as a chat. Leave empty to ask the question as it is. Type {firstName} to use their first name.</span>
                    </div>
                </details>
                <div class="q-tools">
                    <label class="check"><input v-model="f.required" type="checkbox">Must be filled in</label>
                    <span class="q-btns">
                        <DragGrip @dragstart="dr.start($event, i)" @dragend="dr.end" />
                        <button class="ib" type="button" :aria-label="`Move question ${numberOf(i)} up`" :disabled="i === 0" @click="move(i, -1)">↑</button>
                        <button class="ib" type="button" :aria-label="`Move question ${numberOf(i)} down`" :disabled="i === draft.fields.length - 1" @click="move(i, 1)">↓</button>
                        <button class="ib" type="button" :aria-label="`Remove question ${numberOf(i)}`" @click="draft.fields.splice(i, 1)">✕</button>
                    </span>
                </div>
            </div>
            </template>
            <span class="add-row">
                <button class="btn btn-ghost btn-sm" type="button" @click="addField">Add a question</button>
                <button class="btn btn-plain btn-sm" type="button" @click="addStep">Add a step break</button>
            </span>
        </div>

        <div class="field"><label for="fe-btn">Button text</label><input id="fe-btn" v-model="draft.submitLabel" class="inp" type="text" maxlength="40"></div>
        <div class="field"><label for="fe-ok">Message after sending</label><textarea id="fe-ok" v-model="draft.successMessage" class="inp" rows="3" maxlength="300" /></div>

        <div class="fe-actions">
            <button class="btn btn-dark" type="button" :disabled="!!busy" @click="save">{{ busy === 'save' ? 'Saving…' : 'Save form' }}</button>
            <template v-if="canDelete">
                <button v-if="!confirmDelete" class="btn btn-plain danger" type="button" @click="confirmDelete = true">Delete form</button>
                <span v-else class="confirm">
                    Delete this form and all its replies?
                    <button class="btn btn-sm del" type="button" :disabled="!!busy" @click="remove">{{ busy === 'delete' ? 'Deleting…' : 'Yes, delete' }}</button>
                    <button class="btn btn-plain btn-sm" type="button" @click="confirmDelete = false">Keep it</button>
                </span>
            </template>
        </div>
    </section>
</template>

<style scoped>
.fe { display: flex; flex-direction: column; gap: 18px; padding: 24px 28px; }
.fe-head { align-items: center; display: flex; justify-content: space-between; }
h2 { font-size: 20px; margin: 0; }
.field label { font-size: 14px; }
.chat-q summary { color: var(--text-muted); cursor: pointer; font-size: 14px; }
.chat-q[open] summary { margin-bottom: 8px; }
.inp { font-size: 15px; height: 42px; }
textarea.inp { height: auto; line-height: 1.5; padding: 10px 12px; resize: vertical; }
.qs { display: flex; flex-direction: column; gap: 12px; }
.qs-title { font-size: 15px; }
.q { background: var(--paper); border-radius: var(--radius-lg); box-shadow: 0 0 0 1px var(--line-soft); display: flex; flex-direction: column; gap: 12px; padding: 14px; }
.q-row { display: flex; flex-wrap: wrap; gap: 12px; }
.grow { flex: 1 1 240px; }
.q-tools { align-items: center; display: flex; justify-content: space-between; }
.q-btns { align-items: center; display: inline-flex; gap: 2px; }
.check { align-items: center; display: flex; font-size: 14px; gap: 8px; }
.check input { accent-color: var(--quarry); height: 18px; width: 18px; }
.ib { background: transparent; border: 0; border-radius: var(--radius); cursor: pointer; height: 32px; width: 32px; }
.ib:hover:not(:disabled) { background: var(--mist); }
.ib:disabled { opacity: .3; }
.self-start { align-self: flex-start; }
.step { background: var(--white); border-left: 4px solid var(--lichen); }
.add-row { display: flex; flex-wrap: wrap; gap: 8px; }
.fe-actions { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; padding-top: 6px; }
.danger { color: var(--danger); }
.confirm { align-items: center; color: var(--danger); display: flex; flex-wrap: wrap; font-size: 14px; gap: 8px; }
.del { background: var(--danger); color: var(--white); }
</style>
