<script setup lang="ts">
// Admin › Marketing: people who left their email on the coming-soon page, and private sign-up links for before launch.
// Only shows while the coming-soon page is on or someone is on the list
const fetcher = useRequestFetch()
// Register-interest list from the coming-soon page
const signupLink = ref<{ url: string, expiresAt: string } | null>(null)
const linkBusy = ref(false)
const linkCopied = ref(false)
async function makeSignupLink() {
    linkBusy.value = true
    try {
        signupLink.value = await $fetch<{ url: string, expiresAt: string }>('/api/admin/signup-link', { method: 'POST' })
    } finally {
        linkBusy.value = false
    }
}
async function copyLink() {
    if (!signupLink.value) return
    await navigator.clipboard?.writeText(signupLink.value.url).catch(() => {})
    linkCopied.value = true
}
interface Interested { id: string, email: string, name: string | null, business: string | null, createdAt: string }
const { data: interest, refresh: refreshInterest } = await useAsyncData('admin-interest', () => fetcher<Interested[]>('/api/admin/interest'), { default: () => [] })
const showAllInterest = ref(false)
const interestShown = computed(() => showAllInterest.value ? interest.value : interest.value.slice(0, 8))
async function removeInterest(id: string) {
    await $fetch(`/api/admin/interest/${id}`, { method: 'DELETE' })
    await refreshInterest()
}
const { comingSoon } = useRuntimeConfig().public
</script>

<template>
    <section v-if="comingSoon || interest.length" class="panel box" aria-labelledby="ri-h">
        <div class="ri-head">
            <h2 id="ri-h">Registered interest <span class="muted">{{ interest.length }}</span></h2>
            <span class="row">
                <NuxtLink v-if="comingSoon" class="btn btn-ghost btn-sm" to="/">See the coming-soon page</NuxtLink>
                <a v-if="interest.length" class="btn btn-ghost btn-sm" href="/api/admin/interest?format=csv" download>Download CSV</a>
            </span>
        </div>
        <p class="muted small">{{ comingSoon ? 'The home page is showing “coming soon”. People who leave their email appear here, and you get an email for each one.' : 'The full home page is live, so no new sign-ups come in here.' }}</p>
        <ul v-if="interest.length" class="attn">
            <li v-for="p in interestShown" :key="p.id">
                <span class="nu-row"><b>{{ p.name ?? p.email }}</b><span class="row"><span class="muted small">{{ formatWhen(p.createdAt) }}</span><button class="btn btn-plain btn-sm" type="button" :aria-label="`Remove ${p.email}`" @click="removeInterest(p.id)">Remove</button></span></span>
                <span class="muted"><template v-if="p.name">{{ p.email }}</template><template v-if="p.business">{{ p.name ? ' · ' : '' }}{{ p.business }}</template></span>
            </li>
        </ul>
        <button v-if="interest.length > 8" class="btn btn-plain btn-sm" type="button" @click="showAllInterest = !showAllInterest">{{ showAllInterest ? 'Show fewer' : `Show all ${interest.length}` }}</button>
        <p v-if="!interest.length" class="muted">No one yet.</p>
        <div v-if="comingSoon" class="link-box">
            <b>Let someone sign up before launch</b>
            <p class="muted small">Makes a private link to the sign-up form. It works for 7 days, for anyone who has it. Use it to try sign-up yourself or for early testers.</p>
            <button v-if="!signupLink" class="btn btn-ghost btn-sm" type="button" :disabled="linkBusy" @click="makeSignupLink">{{ linkBusy ? 'Making…' : 'Make a sign-up link' }}</button>
            <div v-else class="link-row">
                <input class="inp" type="text" readonly :value="signupLink.url" aria-label="Private sign-up link" @focus="($event.target as HTMLInputElement).select()">
                <button class="btn btn-ghost btn-sm" type="button" @click="copyLink">{{ linkCopied ? 'Copied' : 'Copy' }}</button>
                <span class="muted small">Works until {{ new Date(signupLink.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }}</span>
            </div>
        </div>
    </section>
</template>

<style scoped>
.ri-head { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between; }
.ri-head .row, .nu-row .row { align-items: center; display: inline-flex; gap: 8px; }
.box { display: flex; flex-direction: column; gap: 14px; padding: 18px 20px; }
h2 { font-size: 17px; margin: 0; }
.attn { display: flex; flex-direction: column; list-style: none; margin: 0; padding: 0; }
.attn li { border-top: 1px solid var(--line-soft); display: flex; flex-direction: column; gap: 2px; padding: 10px 0; }
.attn li:first-child { border-top: 0; padding-top: 0; }
.nu-row { display: flex; gap: 10px; justify-content: space-between; }
.small { font-size: 13px; }
.attn-link { color: var(--quarry); text-decoration: none; }
.attn-link:hover { text-decoration: underline; }
.attn .k-p1 b { color: var(--danger); }
.link-box { border-top: 1px solid var(--line-soft); display: flex; flex-direction: column; gap: 8px; margin-top: 8px; padding-top: 14px; }
.link-box p { margin: 0; }
.link-box .btn { align-self: flex-start; }
.link-row { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.link-row .inp { flex: 1 1 280px; font-size: 13px; min-width: 0; }
.muted { color: var(--text-muted); }
</style>
