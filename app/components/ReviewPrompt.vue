<script setup lang="ts">
// Site Overview: asks for a review of Slate once someone has owned a site for 14 days. "Not now" hides it for good
// in this browser; leaving a review hides it everywhere.
const KEY = 'slate-review-prompt-dismissed'
const show = ref(false)
onMounted(async () => {
    try {
        if (localStorage.getItem(KEY)) return
    } catch {
        // Storage blocked: ask anyway
    }
    const r = await $fetch<{ prompt: boolean }>('/api/me/review').catch(() => null)
    show.value = !!r?.prompt
})
function dismiss() {
    show.value = false
    try {
        localStorage.setItem(KEY, '1')
    } catch {
        // Storage blocked
    }
}
</script>

<template>
    <section v-if="show" class="panel rp" aria-labelledby="rp-h">
        <span class="rp-text">
            <b id="rp-h">How are you finding Slate?</b>
            <span>A short review helps other small businesses decide. It takes a minute.</span>
        </span>
        <span class="rp-btns">
            <NuxtLink to="/review" class="btn btn-dark btn-sm">Leave a review</NuxtLink>
            <button type="button" class="btn btn-ghost btn-sm" @click="dismiss">Not now</button>
        </span>
    </section>
</template>

<style scoped>
.rp { align-items: center; display: flex; flex-wrap: wrap; gap: 12px 20px; justify-content: space-between; padding: 16px 20px; }
.rp-text { display: flex; flex-direction: column; gap: 2px; font-size: 14px; }
.rp-text b { font-size: 15px; }
.rp-btns { display: flex; flex-wrap: wrap; gap: 8px; }
</style>
