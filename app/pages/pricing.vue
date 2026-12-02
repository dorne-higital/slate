<script setup lang="ts">
definePageMeta({ layout: 'marketing', middleware: 'marketing' })
const faqs: FaqItem[] = [
    { q: 'How do I get started?', a: 'Tell us about your business on the Get started page. We reply within a working day, build your site with you and send your login.' },
    { q: 'How does the free trial work?', a: `Once your site is ready and you have your login, you get ${TRIAL_DAYS} days with everything in the Business plan, and you don’t need a card. Choose a plan any time during the trial to keep your site online afterwards.` },
    { q: 'What happens when the trial ends?', a: 'If you haven’t chosen a plan, your site is paused rather than deleted. Pick a plan whenever you’re ready and it comes straight back.' },
    { q: 'Can I change plans later?', a: 'Yes. Move up or down from the Billing page whenever you like.' },
    { q: 'Is there a contract or a cancellation fee?', a: 'No. Cancel from your dashboard at any time. Your site stays online until the end of the period you’ve paid for, and you can download everything first.' },
    { q: 'Do your prices include VAT?', a: 'Slate isn’t registered for VAT, so no VAT is added. The price you see is the price you pay.' },
    { q: 'What is the founding customer offer?', a: `Our first ${FOUNDING.places} customers get the Business plan for ${formatPence(foundingPrice('month'))} a month instead of ${formatPence(findPlan('business')!.monthly)} (or ${formatPence(foundingPrice('year'))} a year instead of ${formatPence(findPlan('business')!.yearly)}), for as long as they stay on Business. It’s applied automatically when you choose Business, while places last.` },
    { q: 'Do I get a free domain?', a: 'Yes, on yearly Business and Studio plans: we register a .co.uk, .uk or .org.uk for you and the first year is free. After that it renews at the normal yearly price, which we confirm with you first. One free domain per account.' },
    { q: 'How much does a domain cost?', a: `A new domain costs extra, on top of your plan: from around ${formatPence(Math.min(...Object.values(DOMAIN_PRICES)))} a year, depending on the ending. Prices are set by the domain registries and can change, so we confirm the exact price before buying. Connecting a domain you already own is free.` },
    { q: 'How do I pay?', a: 'By card, through Stripe. Your receipts and invoices are in the Billing page.' },
    { q: 'Will my website mention Slate?', a: 'Only a small “Powered by Slate CMS” link at the bottom of the footer, on every plan. Everything else, from your domain and logo to your colours and words, is yours.' }
]
const page = useMarketingSeo('/pricing', { jsonLd: [pricingJsonLd(), faqJsonLd(faqs)] })
const rows = planRowsFor()
// Phones show one plan at a time beside the features, picked with the buttons above the table
const shown = ref<PlanKey>(TRIAL_PLAN)
const planIndex = computed(() => PLANS.findIndex(p => p.key === shown.value))
/** "Yes" (or "Yes, on every site", "All") reads better as a tick */
const tick = (v: string) => /^(Yes|All)\b/.test(v)
const tickRest = (v: string) => v.replace(/^Yes,?\s*/, '').replace(/^All$/, 'All of them')
const domains = Object.entries(DOMAIN_PRICES).map(([tld, pence]) => ({ tld: `.${tld}`, price: formatPence(pence) }))
const included = ['Hosting on Cloudflare’s network', 'HTTPS on every address', 'A free slatecms.co.uk address', 'Your own domain', 'The full editor', 'Page history', 'Visitor stats without cookies', 'Site health and SEO tools', 'Spam protection on forms', 'Updates, forever']
</script>

<template>
    <div>
        <section class="top mk-wrap">
            <p class="eyebrow">Pricing</p>
            <h1>{{ page.h1 }}</h1>
            <p class="lead">One monthly price covers your hosting, HTTPS, forms and support. Try everything free for {{ TRIAL_DAYS }} days, with no card needed.</p>
        </section>

        <section class="mk-wrap plans" aria-labelledby="plans-h">
            <h2 id="plans-h" class="visually-hidden">Plans</h2>
            <MkPlans />
        </section>

        <section class="mk-section tint">
            <div class="mk-wrap">
                <div class="mk-head"><h2>Compare the plans</h2><p>Starter gets a simple site online. Business adds a blog, online booking, a team and room to grow. Studio is for running several websites.</p></div>

                <div class="switch" role="group" aria-label="Show plan">
                    <button v-for="p in PLANS" :key="p.key" type="button" :aria-pressed="shown === p.key" @click="shown = p.key">{{ p.name }}</button>
                </div>

                <table class="cmp" :class="`show-${planIndex + 2}`">
                    <colgroup><col class="feat"><col v-for="p in PLANS" :key="p.key"></colgroup>
                    <thead>
                        <tr>
                            <th scope="col"><span class="visually-hidden">Feature</span></th>
                            <th v-for="p in PLANS" :key="p.key" scope="col" :class="{ hl: p.key === TRIAL_PLAN }">
                                <span v-if="p.key === TRIAL_PLAN" class="pop">Most popular</span>
                                <span class="name">{{ p.name }}</span>
                                <span class="price"><b>{{ formatPence(p.monthly) }}</b> a month</span>
                                <NuxtLink to="/get-started" class="btn btn-sm" :class="p.key === TRIAL_PLAN ? 'btn-lichen' : 'btn-ghost'">Get started</NuxtLink>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="r in rows" :key="r.label">
                            <th scope="row">{{ r.label }}</th>
                            <td v-for="(v, i) in r.values" :key="i" :class="{ hl: PLANS[i]!.key === TRIAL_PLAN }">
                                <template v-if="tick(v)"><span class="tick" aria-hidden="true" /><span class="visually-hidden">Yes</span> {{ tickRest(v) }}</template>
                                <template v-else>{{ v }}</template>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>

        <section class="mk-section">
            <div class="mk-wrap two">
                <div>
                    <div class="mk-head"><h2>Included in every plan</h2></div>
                    <ul class="ticks">
                        <li v-for="i in included" :key="i">{{ i }}</li>
                    </ul>
                </div>
                <div>
                    <div class="mk-head"><h2>Domains</h2><p>Optional and charged yearly, on top of your plan, with free email forwarding. Connecting a domain you already own is free.</p></div>
                    <table class="dom">
                        <thead><tr><th scope="col">Ending</th><th scope="col">Estimated per year</th></tr></thead>
                        <tbody><tr v-for="d in domains" :key="d.tld"><td>{{ d.tld }}</td><td>around {{ d.price }}</td></tr></tbody>
                    </table>
                    <p class="note"><b>Free for the first year</b> on yearly Business and Studio plans (.co.uk, .uk or .org.uk).</p>
                    <p class="note">These are estimates. Domain prices are set by the registries and can change, so we always confirm the exact price with you before buying.</p>
                </div>
            </div>
        </section>

        <section class="mk-wrap bespoke-band">
            <NuxtLink to="/bespoke" class="bb">
                <span><b>Rather we built it and looked after it for you?</b> Bespoke websites, made to measure with no editor to learn.</span>
                <span class="bb-go">See bespoke websites <span aria-hidden="true">→</span></span>
            </NuxtLink>
        </section>

        <MkFaq :items="faqs" title="Questions about pricing" />
        <MkCta />
    </div>
</template>

<style scoped>
.top { display: flex; flex-direction: column; gap: 18px; padding-bottom: 40px; padding-top: 64px; }
.eyebrow { color: var(--heather); font-size: 15px; font-weight: 700; letter-spacing: .04em; margin: 0; text-transform: uppercase; }
h1 { font-size: clamp(40px, 5.4vw, 64px); font-weight: 900; letter-spacing: -.045em; line-height: 1; margin: 0; max-width: 14em; }
.lead { color: var(--text-body); font-size: 20px; line-height: 1.55; margin: 0; max-width: 36em; }
.plans { padding-bottom: 88px; }
.switch { display: none; }
.cmp { background: var(--white); border-collapse: separate; border-radius: 12px; border-spacing: 0; box-shadow: 0 0 0 1px var(--line), 0 12px 32px -18px rgb(46 52 69 / 25%); table-layout: fixed; width: 100%; }
.cmp col.feat { width: 28%; }
.cmp th, .cmp td { border-bottom: 1px solid var(--line-soft); font-size: 15px; line-height: 1.45; padding: 16px 20px; text-align: left; vertical-align: middle; }
.cmp tbody tr:last-child > * { border-bottom: 0; }
.cmp tbody th { color: var(--text-muted); font-weight: 600; }
.cmp td { color: var(--text-body); }
.cmp thead th { border-bottom: 1px solid var(--line); padding-bottom: 22px; padding-top: 28px; position: relative; vertical-align: bottom; }
.cmp thead .name { display: block; font-size: 20px; font-weight: 800; letter-spacing: -.01em; }
.cmp thead .price { color: var(--text-muted); display: block; font-size: 14px; font-weight: 500; margin: 2px 0 14px; }
.cmp thead .price b { color: var(--text); font-size: 26px; font-weight: 900; letter-spacing: -.03em; }
.cmp thead .btn { width: 100%; }
.pop { background: var(--lichen); border-radius: 999px; color: var(--quarry); font-size: 12px; font-weight: 800; left: 20px; padding: 3px 10px; position: absolute; top: -12px; }
/* The popular plan stands out as one tinted column with an amber outline */
.cmp .hl { background: #fdf6ea; box-shadow: inset 2px 0 0 var(--lichen), inset -2px 0 0 var(--lichen); }
.cmp thead .hl { border-radius: 12px 12px 0 0; box-shadow: inset 2px 0 0 var(--lichen), inset -2px 0 0 var(--lichen), inset 0 2px 0 var(--lichen); }
.cmp tbody tr:last-child .hl { box-shadow: inset 2px 0 0 var(--lichen), inset -2px 0 0 var(--lichen), inset 0 -2px 0 var(--lichen); }
.tick { border-bottom: 2.4px solid var(--ok); border-left: 2.4px solid var(--ok); display: inline-block; height: 6px; margin: 0 6px 3px 2px; transform: rotate(-45deg); vertical-align: middle; width: 12px; }
/* Phones: the features and one plan, switched with the buttons */
@media (max-width: 720px) {
    .switch { background: var(--white); border-radius: 999px; box-shadow: 0 0 0 1px var(--line); display: flex; margin-bottom: 16px; padding: 4px; }
    .switch button { background: none; border: 0; border-radius: 999px; color: var(--text-muted); cursor: pointer; flex: 1; font: inherit; font-size: 15px; font-weight: 700; min-height: 44px; }
    .switch button[aria-pressed='true'] { background: var(--quarry); color: var(--white); }
    .cmp { table-layout: auto; }
    .cmp col, .cmp col.feat { width: auto; }
    .cmp th, .cmp td { padding: 14px 16px; }
    .cmp tbody th { width: 45%; }
    .cmp tr > :not(:first-child) { display: none; }
    .cmp.show-2 tr > :nth-child(2), .cmp.show-3 tr > :nth-child(3), .cmp.show-4 tr > :nth-child(4) { display: table-cell; }
    .cmp thead th:not(:first-child) { border-top-right-radius: 12px; }
    .cmp tbody tr:last-child td { border-bottom-right-radius: 12px; }
}
.two { display: grid; gap: 64px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.ticks { columns: 2; gap: 24px; list-style: none; margin: 0; padding: 0; }
.ticks li { break-inside: avoid; color: var(--text-body); font-size: 16px; margin-bottom: 12px; padding-left: 28px; position: relative; }
.ticks li::before { border-bottom: 2.4px solid var(--ok); border-left: 2.4px solid var(--ok); content: ''; height: 6px; left: 4px; position: absolute; top: 6px; transform: rotate(-45deg); width: 12px; }
.dom { border-collapse: collapse; width: 100%; }
.dom th, .dom td { border-bottom: 1px solid var(--line); font-size: 16px; padding: 12px 4px; text-align: left; }
.dom td:last-child, .dom th:last-child { text-align: right; }
.note { color: var(--text-muted); font-size: 14px; line-height: 1.5; margin: 14px 0 0; }
@media (max-width: 960px) { .two { gap: 40px; grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 600px) { .ticks { columns: 1; } }
.bespoke-band { padding-bottom: 8px; padding-top: 8px; }
.bb { align-items: center; background: #161a24; border-radius: 14px; color: #c9cedb; display: flex; flex-wrap: wrap; font-size: 17px; gap: 12px 24px; justify-content: space-between; line-height: 1.5; padding: 22px 28px; text-decoration: none; }
.bb b { color: var(--white); }
.bb-go { color: var(--lichen); font-weight: 700; white-space: nowrap; }
.bb:hover .bb-go { text-decoration: underline; }
</style>
