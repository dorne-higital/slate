<script setup lang="ts">
// On a demo site from slatecms.co.uk's front page: says it's a demo and offers to start a site from its design.
// In Slate's own colours and font, so it never reads as part of the made-up business.
defineProps<{ makeItYours: string }>()
useHead({ meta: [{ key: 'robots-demo', name: 'robots', content: 'noindex' }] })
</script>

<template>
    <aside class="demo" aria-label="About this demo">
        <p><b>Demo site</b> made with Slate.<span class="wide"> The business is made up.</span></p>
        <a class="go" :href="makeItYours">Make it yours</a>
    </aside>
</template>

<style scoped>
.demo {
    align-items: center;
    background: var(--quarry);
    border-radius: 16px;
    bottom: 20px;
    box-shadow: 0 10px 30px rgb(0 0 0 / 28%);
    color: #fff;
    display: flex;
    font-family: var(--font);
    gap: 14px;
    left: 20px;
    max-width: calc(100vw - 40px);
    padding: 10px 10px 10px 16px;
    position: fixed;
    z-index: 45;
}
.demo p { font-size: 14px; line-height: 1.35; margin: 0; max-width: 15em; }
.go {
    background: var(--lichen);
    border-radius: 999px;
    box-shadow: 0 2px 0 var(--lichen-edge);
    color: var(--quarry);
    flex: none;
    font-size: 15px;
    font-weight: 800;
    padding: 10px 16px;
    text-decoration: none;
}
.go:hover { filter: brightness(1.05); }
.go:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
/* Phones: room for a WhatsApp button on the right */
@media (max-width: 560px) {
    .demo { bottom: 16px; left: 16px; max-width: calc(100vw - 108px); }
    .demo p { font-size: 13px; }
    .wide { display: none; }
}
</style>
