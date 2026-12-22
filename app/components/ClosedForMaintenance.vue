<script setup lang="ts">
// Slate's home page while Slate is closed (NUXT_PUBLIC_MAINTENANCE): a landing page for bespoke websites with the
// guides site's "Project enquiry" form, asked as a chat. Sign in is open again for anyone with an account.
useHead({
    title: 'Websites built for you | Slate',
    meta: [{ name: 'description', content: 'Tell us about your project. We design and build your website, host it and look after the changes. A real person replies within a working day with some thoughts and a rough price.' }]
})

const EMAIL = 'hello@slatecms.co.uk'
const { data } = await useFetch<{ available: boolean, form: FormDefinition | null }>('/api/marketing/enquiry')
const answers = reactive<Record<string, string>>({})
// The demo sites below the enquiry, and the one they came from (Make it yours on a demo links here with ?demo=)
const route = useRoute()
const { data: demos } = await useFetch<ShowcaseCard[]>('/api/marketing/showcase', { default: () => [] })
const liked = ref<ShowcaseCard | null>(demos.value.find(d => d.slug === route.query.demo) ?? null)
// The latest guides, below the demos
const { data: guideList } = await useFetch('/api/marketing/guides', { default: () => ({ guides: [], categories: [] }) })
const guides = computed(() => guideList.value.guides.slice(0, 3))
const when = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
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
            body: { answers, demo: liked.value?.slug, website: website.value, startedAt: startedAt.value, source: savedVisitSource(), turnstile: await turnstile.value?.token() ?? token.value }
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
        <SlateBar><SlimBarLinks /></SlateBar>

        <main class="mk-wrap main">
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
                <p v-if="liked" class="liked">
                    <span>You liked the <b>{{ liked.name }}</b> demo. We’ll start your site from its design.</span>
                    <button type="button" class="back" @click="liked = null">Not this one</button>
                </p>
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

        <section v-if="demos.length" class="mk-wrap demos" aria-labelledby="demos-h">
            <h2 id="demos-h">See what we build</h2>
            <p class="lead">Made-up businesses, each with its own look. Like one? Press <b>Make it yours</b> on it and we’ll start your site from its design.</p>
            <ul class="cards">
                <li v-for="d in demos" :key="d.slug" class="demo-card" :class="{ wide: d.wide }">
                    <a :href="d.url" target="_blank" rel="noopener" class="shot" :aria-label="`View the ${d.name} demo (opens in a new tab)`">
                        <img v-if="d.image" :src="d.image" :alt="`The ${d.name} demo’s home page`" loading="lazy" width="1200" height="800">
                    </a>
                    <div class="body">
                        <p v-if="d.wide" class="bigger">A bigger build</p>
                        <p class="kind">{{ d.kind }}</p>
                        <h3>{{ d.name }}</h3>
                        <p v-if="d.blurb" class="blurb">{{ d.blurb }}</p>
                        <a :href="d.url" target="_blank" rel="noopener" class="btn btn-ghost btn-sm">View the demo</a>
                    </div>
                </li>
            </ul>
        </section>

        <section v-if="guides.length" class="mk-wrap guides" aria-labelledby="guides-h">
            <div class="g-head">
                <div>
                    <h2 id="guides-h">Guides</h2>
                    <p class="lead">Plain-English help with getting found on Google, what to put on your site and the rules UK small businesses need to know.</p>
                </div>
                <div class="g-links">
                    <NuxtLink to="/guides" class="btn btn-ghost btn-sm">All guides</NuxtLink>
                    <NuxtLink to="/help" class="btn btn-ghost btn-sm">Help centre: how to do everything in Slate</NuxtLink>
                </div>
            </div>
            <ul class="g-list">
                <li v-for="g in guides" :key="g.slug">
                    <NuxtLink :to="`/guides/${g.slug}`">
                        <span v-if="g.category" class="kind">{{ g.category.name }}</span>
                        <b>{{ g.title }}</b>
                        <span class="sum">{{ g.summary }}</span>
                        <time :datetime="g.publishedAt">{{ when(g.publishedAt) }}</time>
                    </NuxtLink>
                </li>
            </ul>
        </section>

        <SlimFooter />
    </div>
</template>

<style scoped>
.landing { background: var(--paper); color: var(--quarry); min-height: 100vh; }
.main { align-items: start; display: grid; gap: 64px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); padding-bottom: 96px; padding-top: 48px; }
.intro { display: flex; flex-direction: column; gap: 20px; padding-top: 24px; position: sticky; top: 96px; }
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
.liked { align-items: center; background: color-mix(in srgb, var(--lichen) 18%, var(--white)); border: 1.5px solid var(--lichen); border-radius: 14px; display: flex; flex-wrap: wrap; gap: 8px 16px; justify-content: space-between; margin: 0; padding: 14px 18px; }

/* The latest guides: plain cards, lighter than the demos */
.guides { display: flex; flex-direction: column; gap: 22px; padding-bottom: 88px; }
.g-head { align-items: end; display: flex; flex-wrap: wrap; gap: 16px 32px; justify-content: space-between; }
.g-head > div:first-child { display: flex; flex-direction: column; gap: 12px; }
.g-links { display: flex; flex-wrap: wrap; gap: 10px; }
.guides h2 { font-size: clamp(28px, 3.4vw, 40px); font-weight: 900; letter-spacing: -.035em; margin: 0; }
.guides .lead { font-size: 18px; }
.g-list { display: grid; gap: 20px; grid-template-columns: repeat(3, minmax(0, 1fr)); list-style: none; margin: 0; padding: 0; }
.g-list a { background: var(--white); border: 1.5px solid var(--line); border-radius: 14px; box-sizing: border-box; color: inherit; display: flex; flex-direction: column; gap: 8px; height: 100%; padding: 22px 24px; text-decoration: none; }
.g-list a:hover { border-color: var(--quarry); box-shadow: 4px 4px 0 var(--lichen); }
.g-list b { font-size: 19px; letter-spacing: -.01em; line-height: 1.25; }
.sum { color: var(--text-body); font-size: 15.5px; line-height: 1.55; }
.g-list time { color: var(--text-muted); font-size: 14px; margin-top: auto; padding-top: 4px; }
@media (max-width: 900px) { .g-list { grid-template-columns: minmax(0, 1fr); } }

/* The demo sites */
.demos { display: flex; flex-direction: column; gap: 14px; padding-bottom: 96px; }
.demos h2 { font-size: clamp(28px, 3.4vw, 40px); font-weight: 900; letter-spacing: -.035em; margin: 0; }
.cards { display: grid; gap: 24px; grid-template-columns: repeat(3, minmax(0, 1fr)); list-style: none; margin: 14px 0 0; padding: 0; }
.demo-card { background: var(--white); border: 1.5px solid var(--line); border-radius: 18px; display: flex; flex-direction: column; overflow: hidden; }
.shot { aspect-ratio: 3 / 2; background: var(--mist); border-bottom: 1.5px solid var(--line); display: block; overflow: hidden; }
.shot img { display: block; height: 100%; object-fit: cover; object-position: top; transition: transform .3s ease; width: 100%; }
.shot:hover img { transform: scale(1.03); }
.body { align-items: flex-start; display: flex; flex: 1; flex-direction: column; gap: 6px; padding: 20px 22px 22px; }
.kind { color: var(--lichen-edge); font-size: 13px; font-weight: 800; letter-spacing: .1em; margin: 0; text-transform: uppercase; }
.demo-card h3 { font-size: 22px; font-weight: 800; letter-spacing: -.02em; margin: 0; }
.blurb { color: var(--text-body); margin: 0 0 8px; }
.body .btn { margin-top: auto; }
/* A fuller site: its own row, picture beside the words */
.demo-card.wide { display: grid; grid-column: 1 / -1; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); }
.wide .shot { aspect-ratio: auto; border-bottom: 0; border-right: 1.5px solid var(--line); min-height: 340px; }
.wide .body { gap: 8px; justify-content: center; padding: 36px 40px; }
.wide h3 { font-size: 30px; }
.wide .body .btn { margin-top: 10px; }
.bigger { background: var(--quarry); border-radius: 999px; color: var(--white); font-size: 13px; font-weight: 700; margin: 0 0 6px; padding: 4px 12px; }
@media (max-width: 900px) {
    .cards { grid-template-columns: minmax(0, 1fr); }
    .demo-card.wide { display: flex; }
    .wide .shot { aspect-ratio: 3 / 2; border-bottom: 1.5px solid var(--line); border-right: 0; min-height: 0; }
    .wide .body { padding: 20px 22px 22px; }
    .wide h3 { font-size: 22px; }
}
@media (prefers-reduced-motion: reduce) { .shot img { transition: none; } .shot:hover img { transform: none; } }
@media (max-width: 900px) {
    .main { gap: 36px; grid-template-columns: minmax(0, 1fr); padding-top: 24px; }
    .intro { padding-top: 0; position: static; }
    .lead { font-size: 18px; }
}
</style>
