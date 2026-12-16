<script setup lang="ts">
// Slate's home page while Slate is closed (NUXT_PUBLIC_MAINTENANCE): a landing page for bespoke websites with the
// guides site's "Project enquiry" form, asked as a chat. Sign in is open again for anyone with an account.
useHead({
    title: 'Websites built for you | Slate',
    meta: [{ name: 'description', content: 'Tell us about your project. We design and build your website, host it and look after the changes. A real person replies within a working day with some thoughts and a rough price.' }]
})

const EMAIL = 'hello@slatecms.co.uk'
const { me } = useMe()
const { data } = await useFetch<{ available: boolean, form: FormDefinition | null }>('/api/marketing/enquiry')
const answers = reactive<Record<string, string>>({})
const website = ref('')
const startedAt = ref(0)
onMounted(() => { startedAt.value = Date.now() })
const turnstile = ref<{ reset: () => void, token: () => Promise<string> } | null>(null)
const token = ref('')

const chatting = ref(true)
const sending = ref(false)
const done = ref('')
const error = ref('')
const badField = ref('')

type SendResult = { ok: true, message: string } | { ok: false, message: string, fieldId: string | null }
async function post(): Promise<SendResult> {
    try {
        const r = await $fetch<{ message: string }>('/api/marketing/enquiry', {
            method: 'POST',
            body: { answers, website: website.value, startedAt: startedAt.value, turnstile: await turnstile.value?.token() ?? token.value }
        })
        return { ok: true, message: r.message }
    } catch (e: unknown) {
        const err = e as { data?: { statusMessage?: string, data?: { fieldId?: string } } }
        turnstile.value?.reset()
        return { ok: false, message: err.data?.statusMessage ?? `That didn’t send. Please try again, or email ${EMAIL}.`, fieldId: err.data?.data?.fieldId ?? null }
    }
}

// The normal form, for people who'd rather not chat
async function sendForm() {
    sending.value = true
    error.value = ''
    badField.value = ''
    const r = await post()
    if (r.ok) done.value = r.message
    else {
        error.value = r.message
        badField.value = r.fieldId ?? ''
    }
    sending.value = false
}
const questions = computed(() => (data.value?.form?.fields ?? []).filter(f => f.kind !== 'step' && f.kind !== 'files'))
</script>

<template>
    <div class="landing">
        <header class="top">
            <BrandMark />
            <NuxtLink v-if="me" to="/sites" class="btn btn-ghost btn-sm">Your sites</NuxtLink>
            <NuxtLink v-else to="/login" class="btn btn-ghost btn-sm">Sign in</NuxtLink>
        </header>

        <main class="main">
            <section class="intro">
                <p class="eyebrow">Websites, built for you</p>
                <h1>Tell us about your project.</h1>
                <p class="lead">We design and build your website from scratch, host it, and look after the changes. Answer a few quick questions and we’ll come back within a working day with some thoughts and a rough price.</p>
                <ul class="points">
                    <li>Designed around your business, not a template</li>
                    <li>Hosting, updates and changes looked after</li>
                    <li>A real person replies, usually the same day</li>
                </ul>
                <p class="mail">Rather email? <a :href="`mailto:${EMAIL}`">{{ EMAIL }}</a></p>
            </section>

            <section class="ask" aria-label="Project enquiry">
                <p v-if="!data?.available" class="card muted">The enquiry form isn’t available right now. Please email <a :href="`mailto:${EMAIL}`">{{ EMAIL }}</a>.</p>
                <template v-else-if="data.form">
                    <div class="chat-theme">
                        <FormChat v-if="chatting" :form="data.form" :answers="answers" :send="post" name="Slate" status="Usually replies within a day" @switch="chatting = false" />
                        <div v-else class="card">
                            <p v-if="done" class="done" role="status">{{ done }}</p>
                            <form v-else @submit.prevent="sendForm">
                                <div v-for="f in questions" :key="f.id" class="field">
                                    <label :for="`f-${f.id}`">{{ f.label }}<span v-if="!f.required" class="opt"> (optional)</span></label>
                                    <textarea v-if="f.kind === 'textarea'" :id="`f-${f.id}`" v-model="answers[f.id]" class="inp" rows="5" :required="f.required" :aria-invalid="badField === f.id" />
                                    <select v-else-if="f.kind === 'select'" :id="`f-${f.id}`" v-model="answers[f.id]" class="inp" :required="f.required" :aria-invalid="badField === f.id">
                                        <option value="">Choose…</option>
                                        <option v-for="o in f.options" :key="o" :value="o">{{ o }}</option>
                                    </select>
                                    <input v-else :id="`f-${f.id}`" v-model="answers[f.id]" class="inp" :type="f.kind === 'email' ? 'email' : f.kind === 'phone' ? 'tel' : 'text'" :autocomplete="f.kind === 'email' ? 'email' : f.kind === 'phone' ? 'tel' : 'off'" :required="f.required" :aria-invalid="badField === f.id">
                                </div>
                                <p v-if="error" class="error-box" role="alert">{{ error }}</p>
                                <button class="btn btn-lichen btn-lg" type="submit" :disabled="sending">{{ sending ? 'Sending…' : data.form.submitLabel }}</button>
                                <button type="button" class="back" @click="chatting = true">Back to the chat</button>
                            </form>
                        </div>
                    </div>
                    <div class="hp" aria-hidden="true"><label>Leave this empty <input v-model="website" tabindex="-1" autocomplete="off"></label></div>
                    <TurnstileWidget ref="turnstile" @token="token = $event" />
                    <p class="small">We’ll only use your details to reply to you.</p>
                </template>
            </section>
        </main>
    </div>
</template>

<style scoped>
.landing { background: var(--paper); color: var(--quarry); min-height: 100vh; }
.top { align-items: center; display: flex; justify-content: space-between; margin: 0 auto; max-width: 1180px; padding: 22px 24px; }
.main { align-items: start; display: grid; gap: 64px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); margin: 0 auto; max-width: 1180px; padding: 48px 24px 96px; }
.intro { display: flex; flex-direction: column; gap: 20px; padding-top: 24px; position: sticky; top: 24px; }
.eyebrow { color: var(--lichen-edge); font-size: 14px; font-weight: 800; letter-spacing: .12em; margin: 0; text-transform: uppercase; }
h1 { font-size: clamp(40px, 5.6vw, 68px); font-weight: 900; letter-spacing: -.045em; line-height: 1; margin: 0; }
.lead { color: var(--text-body); font-size: 20px; line-height: 1.55; margin: 0; max-width: 30em; }
.points { display: flex; flex-direction: column; gap: 10px; list-style: none; margin: 4px 0 0; padding: 0; }
.points li { align-items: flex-start; display: flex; font-size: 17px; font-weight: 600; gap: 12px; }
.points li::before { background: var(--lichen); border-radius: 50%; box-shadow: 0 2px 0 var(--lichen-edge); content: ''; flex: none; height: 12px; margin-top: 6px; width: 12px; }
.mail { color: var(--text-muted); font-size: 16px; margin: 8px 0 0; }
.mail a, .card a { color: var(--heather); font-weight: 600; }
.ask { display: flex; flex-direction: column; gap: 12px; }

/* The chat takes its colours from a site theme; give it Slate's */
.chat-theme {
    --site-bg: var(--white);
    --site-surface: var(--mist);
    --site-text: var(--quarry);
    --site-heading: var(--quarry);
    --site-muted: var(--text-muted);
    --site-primary: var(--quarry);
    --site-primary-text: var(--white);
    --site-accent: var(--lichen);
    --site-accent-text: var(--quarry);
    --site-card-radius: 8px;
    --btn-bg: var(--lichen);
    --btn-text: var(--quarry);
}
.chat-theme :deep(.chat) { box-shadow: var(--sheet-edge); }
.chat-theme :deep(.send) { background: var(--lichen); border-radius: 999px; color: var(--quarry); }
.chat-theme :deep(.chat-b) { min-height: 360px; }

.card { background: var(--white); border: 1.5px solid var(--line); border-radius: 18px; display: flex; flex-direction: column; gap: 16px; margin: 0; padding: 28px; }
form { display: flex; flex-direction: column; gap: 16px; }
.field { display: flex; flex-direction: column; gap: 6px; }
.field label { font-weight: 600; }
.opt, .muted { color: var(--text-muted); font-weight: 400; }
.field textarea.inp { height: auto; min-height: 120px; padding-bottom: 10px; padding-top: 10px; resize: vertical; }
form .btn { align-self: flex-start; }
.back { align-self: flex-start; background: none; border: 0; color: var(--heather); cursor: pointer; font: inherit; font-weight: 600; padding: 0; text-decoration: underline; text-underline-offset: 3px; }
.done { background: color-mix(in srgb, var(--ok) 14%, transparent); border-radius: var(--radius-lg); color: var(--ok-text); font-weight: 600; margin: 0; padding: 16px; }
.hp { height: 1px; left: -9999px; overflow: hidden; position: absolute; width: 1px; }
.small { color: var(--text-muted); font-size: 14px; margin: 0; }
@media (max-width: 900px) {
    .main { gap: 36px; grid-template-columns: minmax(0, 1fr); padding-top: 16px; }
    .intro { padding-top: 0; position: static; }
    .lead { font-size: 18px; }
}
</style>
