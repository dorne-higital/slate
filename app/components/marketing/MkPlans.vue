<script setup lang="ts">
// Plan cards, straight from shared/utils/plans.ts. Shows monthly prices until someone picks yearly.
defineProps<{ compact?: boolean }>()
const yearly = ref(false)
// Founding customers: Business at £19 a month while places last (counted from Stripe)
const { data: founding } = useFetch('/api/public/founding', { key: 'founding', default: () => ({ total: FOUNDING.places, left: 0 }) })
const freeDomainLine = 'Free .co.uk domain for the first year'
const cards = computed(() => PLANS.map((p) => {
    const interval: BillingInterval = yearly.value ? 'year' : 'month'
    const list = yearly.value ? p.yearly : p.monthly
    const isFounding = p.key === FOUNDING.plan && (founding.value?.left ?? 0) > 0
    const freeDomain = p.key === 'business' || p.key === 'studio'
    return {
        key: p.key,
        name: p.name,
        tagline: p.tagline,
        price: formatPence(isFounding ? foundingPrice(interval) : list),
        per: yearly.value ? 'a year' : 'a month',
        // Genuine comparisons only: the usual price (founding), or twelve monthly payments (yearly)
        was: isFounding ? formatPence(list) : yearly.value ? formatPence(p.monthly * 12) : '',
        founding: isFounding,
        yearlyPrice: formatPence(isFounding ? foundingPrice('year') : p.yearly),
        twelveMonths: formatPence(p.monthly * 12),
        features: [
            ...(freeDomain ? [yearly.value ? freeDomainLine : `${freeDomainLine} on yearly billing`] : []),
            ...planFeatures(p)
        ],
        highlight: p.key === TRIAL_PLAN
    }
}))
</script>

<template>
    <div class="mk-plans">
        <div class="toggle" role="group" aria-label="Billing period">
            <button type="button" :aria-pressed="!yearly" @click="yearly = false">Monthly</button>
            <button type="button" :aria-pressed="yearly" @click="yearly = true">Yearly <span class="save">2 months free</span></button>
        </div>
        <ul class="cards">
            <li v-for="c in cards" :key="c.key" :class="{ hl: c.highlight }">
                <span v-if="c.highlight" class="pick">Most popular</span>
                <h3>{{ c.name }}</h3>
                <p class="tag">{{ c.tagline }}</p>
                <p class="price"><s v-if="c.was" class="was"><span class="visually-hidden">Usually </span>{{ c.was }}</s> {{ c.price }} <span>{{ c.per }}</span></p>
                <p v-if="c.founding" class="note founding"><b>Founding offer:</b> this price for as long as you stay. {{ founding?.left }} of {{ founding?.total }} places left.</p>
                <p v-else-if="c.was" class="note">Two months free: {{ c.was }} if you paid monthly</p>
                <p v-else class="note">Or <s><span class="visually-hidden">usually </span>{{ c.twelveMonths }}</s> {{ c.yearlyPrice }} a year, two months free</p>
                <NuxtLink class="btn btn-xl" :class="c.highlight ? 'btn-lichen' : 'btn-dark'" to="/get-started">Get started</NuxtLink>
                <ul v-if="!compact" class="feat">
                    <li v-for="f in c.features" :key="f">{{ f }}</li>
                </ul>
            </li>
        </ul>
        <p class="vat">Prices include everything: hosting, HTTPS, support and updates. No VAT is added.</p>
    </div>
</template>

<style scoped>
.mk-plans { display: flex; flex-direction: column; gap: 24px; }
.toggle { align-self: flex-start; background: var(--mist); border-radius: 999px; display: flex; gap: 2px; padding: 4px; }
.toggle button { background: none; border: 0; border-radius: 999px; color: var(--quarry); cursor: pointer; font: inherit; font-size: 15px; font-weight: 600; padding: 8px 18px; }
.save { background: var(--lichen); border-radius: 999px; color: var(--quarry); font-size: 11.5px; font-weight: 800; margin-left: 6px; padding: 2px 8px; vertical-align: 1px; }
.was { color: var(--text-muted); font-size: .55em; font-weight: 600; letter-spacing: 0; margin-right: 2px; text-decoration-thickness: 2px; }
.note s { color: var(--text-muted); }
.note.founding { background: #fdf1dc; border-radius: 6px; color: var(--warn-text); padding: 6px 10px; }
.toggle button[aria-pressed='true'] { background: var(--white); box-shadow: 0 1px 3px rgb(46 52 69 / 18%); }
.cards { display: grid; gap: 20px; grid-template-columns: repeat(3, minmax(0, 1fr)); list-style: none; margin: 0; padding: 0; }
.cards > li { background: var(--white); border-radius: 12px; box-shadow: 0 0 0 1px var(--line); display: flex; flex-direction: column; gap: 10px; padding: 28px; position: relative; }
.cards > li.hl { box-shadow: 0 0 0 2px var(--quarry), 5px 5px 0 var(--lichen); }
.pick { background: var(--lichen); border-radius: 999px; color: var(--quarry); font-size: 12.5px; font-weight: 800; padding: 4px 10px; position: absolute; right: 20px; top: -13px; }
h3 { font-size: 22px; margin: 0; }
.tag { color: var(--text-muted); font-size: 15px; margin: 0; }
.price { font-size: 44px; font-weight: 900; letter-spacing: -.03em; margin: 8px 0 0; }
.price span { color: var(--text-muted); font-size: 16px; font-weight: 500; letter-spacing: 0; }
.note { color: var(--text-muted); font-size: 14px; margin: 0 0 8px; }
.btn-dark { background: var(--quarry); color: var(--white); }
.btn-dark:hover { background: var(--heather); }
.feat { border-top: 1px solid var(--line-soft); display: flex; flex-direction: column; gap: 8px; list-style: none; margin: 10px 0 0; padding: 18px 0 0; }
.feat li { color: var(--text-body); font-size: 15px; padding-left: 26px; position: relative; }
.feat li::before { border-bottom: 2px solid var(--ok); border-left: 2px solid var(--ok); content: ''; height: 5px; left: 3px; position: absolute; top: 6px; transform: rotate(-45deg); width: 10px; }
.vat { color: var(--text-muted); font-size: 14px; margin: 0; }
@media (max-width: 960px) { .cards { grid-template-columns: minmax(0, 1fr); max-width: 520px; } }
</style>
