<script setup lang="ts">
// A form asked as a chat: one question at a time as message bubbles, answers checked as they're given (the rules
// are in shared/utils/formChat). Sending goes through the Form block's own `send`, so the honeypot, timing check,
// notifications and connections are exactly those of the normal form.
type SendResult = { ok: true, message: string } | { ok: false, message: string, fieldId: string | null }
const props = defineProps<{
    form: FormDefinition
    answers: Record<string, any>
    send: () => Promise<SendResult>
    name?: string
    status?: string
    avatar?: string
    preview?: boolean
}>()
const emit = defineEmits<{ switch: [] }>()
const uid = useId()

const qs = computed(() => chatQuestions(props.form.fields))
const at = ref(0)
const current = computed(() => qs.value[at.value])
type Bubble = { me: boolean, text: string, skipped?: boolean }
const log = ref<Bubble[]>([])
const draft = ref('')
const state = ref<'asking' | 'sending' | 'sent'>('asking')
const input = ref<HTMLInputElement | HTMLTextAreaElement | null>(null)

function ask() {
    const f = current.value
    if (f) log.value.push({ me: false, text: chatAsk(f, props.form.fields, props.answers) })
}
onMounted(() => {
    // Answers carried over from the normal form: start at the first question still to answer
    const first = qs.value.findIndex(f => !String(props.answers[f.id] ?? '').trim())
    if (first > 0) {
        for (const f of qs.value.slice(0, first)) {
            log.value.push({ me: false, text: chatAsk(f, props.form.fields, props.answers) }, { me: true, text: String(props.answers[f.id]) })
        }
        at.value = first
    }
    ask()
})

// The messages sit in a fixed-height box that scrolls: keep the newest one in view
const body = ref<HTMLElement | null>(null)
watch(() => [log.value.length, state.value], () => nextTick(() => {
    if (body.value) body.value.scrollTop = body.value.scrollHeight
}))

function focusInput() {
    nextTick(() => input.value?.focus())
}

async function answer(value: string) {
    const f = current.value
    if (!f || state.value !== 'asking' || props.preview) return
    const v = value.trim()
    log.value.push(v ? { me: true, text: v } : { me: true, text: 'Skipped', skipped: true })
    draft.value = ''
    const problem = chatProblem(f, v)
    if (problem) {
        log.value.push({ me: false, text: problem })
        return focusInput()
    }
    props.answers[f.id] = v
    at.value++
    if (at.value < qs.value.length) {
        ask()
        return focusInput()
    }
    state.value = 'sending'
    const res = await props.send()
    if (res.ok) {
        log.value.push({ me: false, text: res.message })
        state.value = 'sent'
        return
    }
    // The server didn't like an answer: say so and ask that question again
    log.value.push({ me: false, text: res.message })
    const back = qs.value.findIndex(q => q.id === res.fieldId)
    at.value = back >= 0 ? back : qs.value.length - 1
    state.value = 'asking'
    ask()
    focusInput()
}

function onKey(e: KeyboardEvent) {
    // Long answers: Enter sends, Shift+Enter starts a new line
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault()
        answer(draft.value)
    }
}

const progress = computed(() => state.value === 'sent' ? 'Sent ✓' : `${Math.min(at.value + 1, qs.value.length)} / ${qs.value.length}`)
const choices = computed(() => current.value?.kind === 'select' ? current.value.options ?? [] : [])
const initial = computed(() => (props.name || '').trim().charAt(0).toUpperCase())
</script>

<template>
    <div class="fc">
        <div class="chat">
            <div class="chat-h">
                <img v-if="avatar" :src="avatar" alt="" class="ava">
                <span v-else class="ava" aria-hidden="true">{{ initial }}</span>
                <span class="who">
                    <b v-if="name">{{ name }}</b>
                    <small v-if="status">{{ status }}</small>
                </span>
                <span class="pg">{{ progress }}</span>
            </div>
            <div ref="body" class="chat-b" role="log" aria-live="polite" :aria-label="`Chat with ${name || 'us'}`">
                <p v-for="(b, i) in log" :key="i" class="msg" :class="{ me: b.me, skipped: b.skipped }">
                    <span class="visually-hidden">{{ b.me ? 'You:' : `${name || 'Us'}:` }} </span>{{ b.text }}
                </p>
                <div v-if="state === 'asking' && current && (choices.length || !current.required)" class="quick">
                    <button v-for="(c, i) in choices" :key="c" type="button" class="chip" :class="`t${(i % 4) + 1}`" :disabled="preview" @click="answer(c)">{{ c }}</button>
                    <button v-if="!current.required" type="button" class="chip plain" :disabled="preview" @click="answer('')">Skip</button>
                </div>
                <p v-if="state === 'sending'" class="msg typing">Sending…</p>
            </div>
            <form v-if="state !== 'sent' && current" class="chat-f" novalidate @submit.prevent="answer(draft)">
                <label :for="`${uid}-in`" class="visually-hidden">{{ current.label }}</label>
                <textarea v-if="current.kind === 'textarea'" :id="`${uid}-in`" ref="input" v-model="draft" rows="2" :placeholder="current.label" :disabled="state === 'sending'" @keydown="onKey" />
                <input
                    v-else
                    :id="`${uid}-in`"
                    ref="input"
                    v-model="draft"
                    :type="current.kind === 'email' ? 'email' : current.kind === 'phone' ? 'tel' : 'text'"
                    :autocomplete="current.kind === 'email' ? 'email' : current.kind === 'phone' ? 'tel' : 'off'"
                    :placeholder="current.kind === 'select' ? 'Or type one of the answers' : current.label"
                    :disabled="state === 'sending'"
                >
                <button class="blk-btn send" type="submit" :disabled="state === 'sending' || preview">Send</button>
            </form>
        </div>
        <p v-if="state !== 'sent'" class="switch">Not a chat person? <button type="button" class="linkbtn" @click="emit('switch')">Use a normal form instead</button></p>
    </div>
</template>

<style scoped>
.fc { display: flex; flex-direction: column; gap: 14px; }
.chat { background: var(--site-bg); border: var(--site-card-border, 1.5px solid color-mix(in srgb, var(--site-text) 18%, transparent)); border-radius: calc(var(--site-card-radius) + 10px); color: var(--site-text); overflow: hidden; }
.chat-h { align-items: center; background: var(--site-surface); border-bottom: var(--site-card-border, 1.5px solid color-mix(in srgb, var(--site-text) 12%, transparent)); display: flex; gap: 12px; padding: 14px 18px; }
.ava { align-items: center; background: var(--site-tint-3, var(--site-accent)); border: var(--site-card-border, 0); border-width: 1.5px; border-radius: 50%; color: var(--site-tint-3-text, var(--site-accent-text)); display: grid; flex: none; font-weight: 700; height: 40px; object-fit: cover; place-items: center; width: 40px; }
.who { display: flex; flex-direction: column; min-width: 0; }
.who b { color: var(--site-heading); font-size: 16px; }
.who small { color: var(--site-muted); font-size: 13px; }
.pg { background: var(--site-bg); border: 1.5px solid color-mix(in srgb, var(--site-heading) 60%, transparent); border-radius: 999px; color: var(--site-heading); font-family: var(--site-eyebrow-font, inherit); font-size: 12px; margin-left: auto; padding: 3px 10px; white-space: nowrap; }
.chat-b { display: flex; flex-direction: column; gap: 10px; height: min(380px, 60vh); overflow-y: auto; overscroll-behavior: contain; padding: 20px 18px; scroll-behavior: smooth; }
.msg { align-self: flex-start; background: var(--site-surface); border-radius: 16px 16px 16px 4px; font-size: 15px; line-height: 1.5; margin: 0; max-width: 82%; padding: 10px 14px; white-space: pre-wrap; }
.msg.me { align-self: flex-end; background: var(--site-tint-3, var(--site-primary)); border: var(--site-card-border, 0); border-radius: 16px 16px 4px 16px; border-width: 1.5px; color: var(--site-tint-3-text, var(--site-primary-text)); }
.msg.skipped { font-style: italic; opacity: .75; }
.msg.typing { opacity: .7; }
.quick { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; }
.chip { background: var(--site-bg); border: 1.5px solid var(--site-heading); border-radius: 999px; color: var(--site-heading); cursor: pointer; font: inherit; font-size: 14px; font-weight: 600; min-height: 44px; padding: 4px 14px; }
.chip.t1 { background: var(--site-tint-1, var(--site-surface)); color: var(--site-tint-1-heading, var(--site-heading)); }
.chip.t2 { background: var(--site-tint-2, var(--site-surface)); color: var(--site-tint-2-heading, var(--site-heading)); }
.chip.t3 { background: var(--site-tint-3, var(--site-surface)); color: var(--site-tint-3-heading, var(--site-heading)); }
.chip.t4 { background: var(--site-tint-4, var(--site-surface)); color: var(--site-tint-4-heading, var(--site-heading)); }
.chip:hover:not(:disabled) { filter: brightness(.95); }
.chip:focus-visible, .linkbtn:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 3px; }
.chip:disabled { cursor: default; }
.chat-f { background: color-mix(in srgb, var(--site-bg) 40%, #fff); border-top: var(--site-card-border, 1.5px solid color-mix(in srgb, var(--site-text) 12%, transparent)); display: flex; gap: 8px; padding: 12px; }
.chat-f input, .chat-f textarea { background: var(--site-bg); border: 1.5px solid color-mix(in srgb, var(--site-heading) 70%, transparent); border-radius: 999px; color: var(--site-text); flex: 1; font: inherit; font-size: 16px; min-height: 46px; min-width: 0; padding: 0 16px; }
.chat-f textarea { border-radius: 18px; padding: 11px 16px; resize: vertical; }
.chat-f input:focus, .chat-f textarea:focus { outline: 2px solid var(--site-primary); outline-offset: 2px; }
.send { border: 0; cursor: pointer; font: inherit; font-weight: 700; min-height: 46px; padding: 0 20px; }
.send:disabled { cursor: default; opacity: .7; }
.switch { font-size: 15px; margin: 0; }
.linkbtn { background: none; border: 0; color: var(--site-heading); cursor: pointer; font: inherit; font-weight: 600; padding: 0; text-decoration: underline; text-underline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .chip { transition: none; } .chat-b { scroll-behavior: auto; } }
</style>
