<script setup lang="ts">
// Review Slate: one review per person. Once sent it shows here with Edit, so it can't be sent twice.
definePageMeta({ middleware: 'auth' })
useHead({ title: 'Review Slate · Slate' })
const { me } = useMe()

interface Saved { rating: number, text: string, nameStyle: ReviewNameStyle, siteId: string | null, showLink: boolean }
const { data, refresh } = await useFetch<{ review: Saved | null, sites: { id: string, name: string }[] }>('/api/me/review')

const editing = ref(false)
const saving = ref(false)
const error = ref('')
const form = reactive({ rating: 0, text: '', nameStyle: 'full' as ReviewNameStyle, siteId: '', showLink: false, permission: false })
function startEdit() {
    const r = data.value?.review
    Object.assign(form, r
        ? { rating: r.rating, text: r.text, nameStyle: r.nameStyle, siteId: r.siteId ?? '', showLink: r.showLink, permission: true }
        : { rating: 0, text: '', nameStyle: 'full', siteId: data.value?.sites.length === 1 ? data.value.sites[0]!.id : '', showLink: false, permission: false })
    error.value = ''
    editing.value = true
}
watchEffect(() => {
    if (data.value && !data.value.review && !editing.value) startEdit()
})

async function save() {
    saving.value = true
    error.value = ''
    try {
        await $fetch('/api/me/review', { method: 'PUT', body: { ...form, siteId: form.siteId || null } })
        await refresh()
        editing.value = false
    } catch (e) {
        error.value = (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'That didn’t save. Try again in a moment.'
    } finally {
        saving.value = false
    }
}

const siteName = (id: string | null | undefined) => data.value?.sites.find(s => s.id === id)?.name ?? null
const shownAs = computed(() => {
    const r = editing.value ? { ...form, siteId: form.siteId || null } : data.value?.review
    return r ? reviewerName(me.value?.name ?? '', siteName(r.siteId), r.nameStyle) : ''
})
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n)
</script>

<template>
    <div>
        <SlateBar>
            <span class="top-links">
                <NuxtLink to="/sites" class="btn btn-ghost btn-sm">Your sites</NuxtLink>
            </span>
        </SlateBar>
        <div class="wrap">
            <h1>Review Slate</h1>
            <p class="muted">A few words about working with Slate help other small businesses decide. Thank you for taking the time.</p>

            <section v-if="data?.review && !editing" class="panel box" aria-labelledby="yr-h">
                <h2 id="yr-h">Your review</h2>
                <p class="stars" :aria-label="`${data.review.rating} out of 5 stars`">{{ stars(data.review.rating) }}</p>
                <blockquote class="quote">{{ data.review.text }}</blockquote>
                <p class="muted small">Shown as {{ shownAs }}<template v-if="data.review.showLink && siteName(data.review.siteId)">, with a link to {{ siteName(data.review.siteId) }}</template>.</p>
                <div><button type="button" class="btn btn-ghost" @click="startEdit">Edit your review</button></div>
            </section>

            <form v-else class="panel box" @submit.prevent="save">
                <fieldset class="field">
                    <legend class="lb">How many stars?</legend>
                    <div class="star-row">
                        <label v-for="n in 5" :key="n" class="star" :class="{ on: n <= form.rating }">
                            <input v-model="form.rating" type="radio" name="rating" :value="n" class="sr">
                            <span aria-hidden="true">★</span><span class="sr">{{ n }} {{ n === 1 ? 'star' : 'stars' }}</span>
                        </label>
                    </div>
                </fieldset>
                <div class="field">
                    <label for="rv-text" class="lb">What would you tell another business about Slate?</label>
                    <textarea id="rv-text" v-model="form.text" class="inp area" maxlength="1000" rows="5" placeholder="How it went, what you like about your site, anything that stood out" />
                    <span class="help">{{ form.text.length }} of 1,000 characters</span>
                </div>
                <div v-if="data?.sites.length" class="field">
                    <label for="rv-site" class="lb">Which site is it about?</label>
                    <select id="rv-site" v-model="form.siteId" class="inp">
                        <option value="">None in particular</option>
                        <option v-for="s in data.sites" :key="s.id" :value="s.id">{{ s.name }}</option>
                    </select>
                    <label v-if="form.siteId" class="check"><input v-model="form.showLink" type="checkbox"> Slate can link to my site next to my review</label>
                </div>
                <fieldset class="field">
                    <legend class="lb">How should we name you?</legend>
                    <label v-for="s in REVIEW_NAME_STYLES" :key="s.value" class="check"><input v-model="form.nameStyle" type="radio" name="nameStyle" :value="s.value"> {{ s.label }}</label>
                    <span class="help">Shown as: {{ shownAs }}</span>
                </fieldset>
                <label class="check"><input v-model="form.permission" type="checkbox"> Slate can show this review on its websites</label>
                <p v-if="error" class="err" role="alert">{{ error }}</p>
                <div class="btns">
                    <button type="submit" class="btn btn-dark" :disabled="saving">{{ data?.review ? 'Save changes' : 'Send review' }}</button>
                    <button v-if="data?.review" type="button" class="btn btn-ghost" @click="editing = false">Cancel</button>
                </div>
            </form>
        </div>
    </div>
</template>

<style scoped>
.wrap { display: flex; flex-direction: column; gap: 16px; margin: 0 auto; max-width: 680px; padding: 32px 16px 64px; }
.top-links { display: flex; gap: 8px; margin-left: auto; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
h2 { font-size: 18px; margin: 0; }
.muted { margin: 0; }
.box { display: flex; flex-direction: column; gap: 18px; padding: 20px; }
.field { border: 0; display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; }
.lb { font-size: 14px; font-weight: 600; padding: 0; }
.inp { font-size: 15px; min-height: 42px; }
.area { height: auto; line-height: 1.5; min-height: 130px; padding: 10px 12px; resize: vertical; }
.check { align-items: center; display: flex; font-size: 15px; font-weight: 400; gap: 8px; }
.small { font-size: 13px; }
.err { color: var(--danger, #b42318); font-size: 14px; margin: 0; }
.btns { display: flex; flex-wrap: wrap; gap: 8px; }
.star-row { display: flex; gap: 4px; }
.star { color: #c9ccd4; cursor: pointer; font-size: 34px; line-height: 1; }
.star.on { color: #e8a33a; }
.star:has(input:focus-visible) { border-radius: 6px; outline: 2px solid var(--ink, #1d2230); outline-offset: 2px; }
.stars { color: #e8a33a; font-size: 22px; letter-spacing: 2px; margin: 0; }
.quote { border-left: 3px solid var(--mist, #e6e8ee); font-size: 17px; line-height: 1.55; margin: 0; padding-left: 14px; white-space: pre-wrap; }
.sr { clip: rect(0 0 0 0); height: 1px; overflow: hidden; position: absolute; white-space: nowrap; width: 1px; }
</style>
