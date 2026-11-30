<script setup lang="ts">
// The login link from an approved application: choose a password, get signed in, land on your site.
useHead({ title: 'Welcome to Slate', meta: [{ name: 'robots', content: 'noindex' }] })
const route = useRoute()
const token = typeof route.query.token === 'string' ? route.query.token : ''
const { data: who } = await useAsyncData('welcome', () => token
    ? useRequestFetch()<{ name: string, email: string, business: string }>('/api/welcome', { query: { token } }).catch(() => null)
    : Promise.resolve(null))
const { refresh } = useMe()
const password = ref('')
const show = ref(false)
const busy = ref(false)
const error = ref('')
async function submit() {
    error.value = ''
    if (password.value.length < 10) {
        error.value = 'Your password needs at least 10 characters.'
        return
    }
    busy.value = true
    try {
        const { siteId } = await $fetch<{ siteId: string | null }>('/api/welcome', { method: 'POST', body: { token, password: password.value } })
        await refresh()
        await navigateTo(siteId ? `/sites/${siteId}` : '/sites')
    } catch (err) {
        error.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Something went wrong. Please try again.'
        busy.value = false
    }
}
</script>

<template>
    <div class="wrap">
        <NuxtLink to="/" aria-label="Slate home" class="home-link"><BrandMark /></NuxtLink>
        <div v-if="!who" class="panel card">
            <h1>This link doesn’t work any more</h1>
            <p class="big">Login links work once and last 7 days. Email <b>hello@slatecms.co.uk</b> and we’ll send a new one. Already chosen your password? <NuxtLink to="/login">Log in</NuxtLink>.</p>
        </div>
        <form v-else class="panel card" @submit.prevent="submit">
            <p class="eyebrow">Your site is ready</p>
            <h1>Welcome, {{ who.name.split(' ')[0] }}</h1>
            <p class="big">Choose a password for <b>{{ who.email }}</b>. Then we’ll take you straight to the {{ who.business }} website.</p>
            <p v-if="error" class="error-box" role="alert">{{ error }}</p>
            <div class="field">
                <label for="wl-pass">Choose a password</label>
                <span class="pw">
                    <input id="wl-pass" v-model="password" class="inp" :type="show ? 'text' : 'password'" autocomplete="new-password" minlength="10" required>
                    <button type="button" class="btn btn-plain btn-sm" :aria-pressed="show" @click="show = !show">{{ show ? 'Hide' : 'Show' }}</button>
                </span>
                <span class="help">At least 10 characters. A few words together is easy to remember.</span>
            </div>
            <input type="email" :value="who.email" autocomplete="username" hidden>
            <button class="btn btn-dark btn-lg" type="submit" :disabled="busy">{{ busy ? 'Opening your site…' : 'Save and open my site' }}</button>
        </form>
    </div>
</template>

<style scoped>
.wrap { align-items: center; display: flex; flex-direction: column; gap: 32px; min-height: 100vh; padding: 64px 16px; }
.home-link { text-decoration: none; }
.card { display: flex; flex-direction: column; gap: 18px; max-width: 460px; padding: 32px; width: 100%; }
.eyebrow { color: var(--heather); font-size: 13px; font-weight: 700; letter-spacing: .08em; margin: 0 0 -10px; text-transform: uppercase; }
h1 { font-size: 30px; font-weight: 900; letter-spacing: -.035em; margin: 0; }
.big { color: var(--text-body); font-size: 16px; line-height: 1.55; margin: 0; }
.big a { color: var(--heather); }
.pw { align-items: center; display: flex; gap: 8px; }
.pw .inp { flex: 1; min-width: 0; }
</style>
