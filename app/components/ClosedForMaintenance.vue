<script setup lang="ts">
// Slate's home page while it's closed for maintenance (NUXT_PUBLIC_MAINTENANCE). No links anywhere: there's nowhere to go.
useHead({
    title: 'Slate is closed for maintenance',
    meta: [{ name: 'description', content: 'Slate is closed for a little maintenance and will be back soon. Websites built with Slate are open as usual.' }, { name: 'robots', content: 'noindex' }]
})
// Tell search engines it's a short break, not a new home page
if (import.meta.server) {
    const event = useRequestEvent()
    if (event) setResponseStatus(event, 503, 'Closed for maintenance')
    useResponseHeader('retry-after').value = '3600'
}
</script>

<template>
    <main class="closed">
        <div class="brand"><BrandMark /></div>

        <div class="roof" aria-hidden="true">
            <span class="tile t1" />
            <span class="tile t2" />
            <span class="tile t3" />
            <span class="ladder"><i /><i /><i /><i /><i /></span>
            <span class="cone" />
        </div>

        <p class="eyebrow">Closed for maintenance</p>
        <h1>We’re up on the roof, re‑laying a few slates.</h1>
        <p class="lead">Slate is having a bit of a tidy up. Put the kettle on and we’ll be back before it’s gone cold. Probably.</p>
        <p class="note"><span class="dot" aria-hidden="true" /> Websites built with Slate are open as usual.</p>
    </main>
</template>

<style scoped>
.closed { align-items: center; background: var(--paper); color: var(--quarry); display: flex; flex-direction: column; gap: 18px; justify-content: center; min-height: 100vh; overflow: hidden; padding: 48px 20px; position: relative; text-align: center; }
.closed::before { background-image: repeating-linear-gradient(-45deg, rgb(232 163 58 / 16%) 0 22px, transparent 22px 44px); content: ''; height: 14px; left: 0; position: absolute; right: 0; top: 0; }
.closed::after { background-image: repeating-linear-gradient(-45deg, rgb(232 163 58 / 16%) 0 22px, transparent 22px 44px); bottom: 0; content: ''; height: 14px; left: 0; position: absolute; right: 0; }
.brand { margin-bottom: 18px; }

/* Three slates being stacked, a ladder and a cone */
.roof { height: 150px; margin-bottom: 10px; position: relative; width: 240px; }
.tile { background: var(--quarry); border-radius: 6px; box-shadow: 0 6px 0 rgb(46 52 69 / 18%); height: 22px; left: 50%; position: absolute; width: 120px; }
.t1 { bottom: 0; transform: translateX(-50%) rotate(-2deg); }
.t2 { animation: lay 3.2s ease-in-out infinite; background: var(--heather); bottom: 30px; transform: translateX(-42%) rotate(3deg); }
.t3 { animation: lay 3.2s ease-in-out .6s infinite; background: var(--split); bottom: 60px; transform: translateX(-56%) rotate(-4deg); }
.ladder { bottom: 0; display: flex; flex-direction: column; gap: 14px; height: 140px; justify-content: space-evenly; left: 8px; padding: 0 2px; position: absolute; transform: rotate(-12deg); transform-origin: bottom; width: 30px; }
.ladder::before, .ladder::after { background: var(--lichen-edge); border-radius: 3px; bottom: 0; content: ''; position: absolute; top: 0; width: 5px; }
.ladder::before { left: 0; }
.ladder::after { right: 0; }
.ladder i { background: var(--lichen); border-radius: 2px; display: block; height: 4px; }
.cone { border-bottom: 46px solid var(--lichen); border-left: 17px solid transparent; border-right: 17px solid transparent; bottom: 0; height: 0; position: absolute; right: 14px; width: 0; }
.cone::after { background: var(--white); content: ''; height: 7px; left: -9px; position: absolute; top: 20px; width: 18px; }
@keyframes lay {
    0%, 100% { translate: 0 0; }
    50% { translate: 0 -12px; }
}

.eyebrow { color: var(--lichen-edge); font-size: 14px; font-weight: 800; letter-spacing: .12em; margin: 0; text-transform: uppercase; }
h1 { font-size: clamp(34px, 5.4vw, 60px); font-weight: 900; letter-spacing: -.045em; line-height: 1.02; margin: 0; max-width: 13em; }
.lead { color: var(--text-body); font-size: 20px; line-height: 1.55; margin: 0; max-width: 30em; }
.note { align-items: center; background: var(--white); border-radius: 999px; box-shadow: 0 0 0 1px var(--line); color: var(--text-body); display: inline-flex; font-size: 15px; gap: 10px; margin: 14px 0 0; padding: 9px 16px; }
.dot { background: var(--ok); border-radius: 50%; box-shadow: 0 0 0 4px rgb(78 156 119 / 18%); height: 8px; width: 8px; }

@media (prefers-reduced-motion: reduce) {
    .t2, .t3 { animation: none; }
}
</style>
