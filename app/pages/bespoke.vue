<script setup lang="ts">
// Bespoke websites: built by hand and looked after for the client, not on the CMS. Deliberately its own look.
definePageMeta({ layout: 'marketing', middleware: 'marketing' })
const pounds = (p: number) => `£${(p / 100).toLocaleString('en-GB')}`
const was = pounds(BESPOKE.buildWas)
const build = pounds(BESPOKE.build)
const care = pounds(BESPOKE.careMonthly)
const hourly = pounds(BESPOKE.hourly)

const faqs: FaqItem[] = [
    { q: 'What do I get for the build price?', a: `A site designed and built for your business, with your words and photos, set up on your domain and ready for Google. ${build} is where most small business sites start. After a chat we send a fixed quote, so you know the full price before anything starts.` },
    { q: 'Can I edit it myself?', a: 'No, and that’s the point: you tell us what to change and we do it. If you’d rather make your own changes, a Slate plan is the better fit, and we can move your site onto Slate later if you change your mind.' },
    { q: 'What does the care plan cover?', a: `Hosting, the security certificate, backups, updates and security checks, plus up to ${BESPOKE.careHours} hour of changes every month. Bigger jobs are ${hourly} an hour, and we always tell you the cost first.` },
    { q: 'How do I pay?', a: 'Half of the build price to start and half when your site goes live. The care plan starts when the site is live and is paid monthly.' },
    { q: 'Is the website mine?', a: 'Your words, photos and domain are always yours. If you ever leave, we’ll help you move them wherever you want.' },
    { q: 'How long does it take?', a: 'It depends on the site. We agree a launch date with you before we start, and you see the design before we build it.' }
]

const page = useMarketingSeo('/bespoke', {
    jsonLd: [
        { '@context': 'https://schema.org', '@type': 'Service', 'name': 'Bespoke website design and build', 'provider': { '@type': 'Organization', 'name': 'Slate', 'url': MARKETING_SITE }, 'areaServed': 'GB', 'offers': [{ '@type': 'Offer', 'name': 'Design and build', 'price': (BESPOKE.build / 100).toFixed(2), 'priceCurrency': 'GBP' }, { '@type': 'Offer', 'name': 'Care plan', 'price': (BESPOKE.careMonthly / 100).toFixed(2), 'priceCurrency': 'GBP', 'priceSpecification': { '@type': 'UnitPriceSpecification', 'price': (BESPOKE.careMonthly / 100).toFixed(2), 'priceCurrency': 'GBP', 'unitText': 'MONTH' } }] },
        faqJsonLd(faqs)
    ]
})

const builds = [
    { title: 'A design that’s only yours', text: 'Not a template. Layouts, colours and details made around your business and the people you want to reach.' },
    { title: 'Features made to measure', text: 'Price calculators, booking flows, members’ areas, product finders, maps, animations. If it belongs on a website, we can build it.' },
    { title: 'Connected to your tools', text: 'Your booking system, your shop, your newsletter, your CRM. We wire them in so they work as one.' },
    { title: 'Fast and found', text: 'Quick to load on any phone, set up properly for Google, and tested before it goes live.' }
]
const steps = [
    { title: 'A chat', text: 'Tell us about your business and what you want your site to do. Free, and no obligation.' },
    { title: 'A fixed quote', text: 'We send a clear price and a launch date. Nothing starts until you’re happy with both.' },
    { title: 'Design, then build', text: 'You see and approve the design first. Then we build it and show you as it comes together.' },
    { title: 'Live, and looked after', text: 'We launch it on your domain and look after it from then on. Want a change? Just ask.' }
]
const carePoints = ['Hosting, security certificate and backups', 'Updates and security checks', `Up to ${BESPOKE.careHours} hour of changes every month`, `Extra work at ${hourly} an hour, priced before we start`, 'A real person to email']
</script>

<template>
    <div class="bs">
        <!-- Dark opening, on a faint drafting grid -->
        <section class="hero">
            <div class="grid-bg" aria-hidden="true" />
            <div class="mk-wrap hero-in">
                <div class="hero-words">
                    <p class="eyebrow"><span class="dot" aria-hidden="true" /> Bespoke websites</p>
                    <h1>{{ page.h1 }}</h1>
                    <p class="lead">When a template won’t do. We design and build your site from scratch, host it, and make every change for you. No website builder to learn, no logins to remember. Just tell us what you need.</p>
                    <div class="ctas">
                        <NuxtLink to="/contact?about=bespoke" class="btn btn-lichen btn-xl">Get a quote</NuxtLink>
                        <a href="#how" class="ghost">How it works <span aria-hidden="true">↓</span></a>
                    </div>
                </div>

                <aside class="ticket" aria-label="Prices">
                    <span class="tag">Launch offer</span>
                    <p class="t-label">Design and build</p>
                    <p class="t-price"><s :aria-label="`was ${was}`">{{ was }}</s> <b>{{ build }}</b></p>
                    <p class="t-small">One-off, from. Fixed quote after a chat.</p>
                    <hr>
                    <p class="t-label">Care plan</p>
                    <p class="t-price small"><b>{{ care }}</b><span>/month</span></p>
                    <p class="t-small">Hosting, updates and an hour of changes every month.</p>
                </aside>
            </div>
        </section>

        <!-- The pitch -->
        <section class="mk-wrap statement">
            <p class="big">Not every business fits a template.</p>
            <p class="body">Slate’s plans are perfect if you want to run your own website. But some businesses need something a template can’t give them, or simply never want to touch their website. That’s what bespoke is for: a site made just for you, and someone to look after it.</p>
        </section>

        <section class="mk-wrap builds" aria-labelledby="b-h">
            <h2 id="b-h" class="sec-title">What we build</h2>
            <ol class="numbered">
                <li v-for="(b, i) in builds" :key="b.title">
                    <span class="num" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
                    <div><h3>{{ b.title }}</h3><p>{{ b.text }}</p></div>
                </li>
            </ol>
        </section>

        <!-- How it works: a line through four steps -->
        <section id="how" class="how">
            <div class="mk-wrap">
                <h2 class="sec-title">How it works</h2>
                <ol class="steps">
                    <li v-for="(s, i) in steps" :key="s.title">
                        <span class="step-n" aria-hidden="true">{{ i + 1 }}</span>
                        <h3>{{ s.title }}</h3>
                        <p>{{ s.text }}</p>
                    </li>
                </ol>
            </div>
        </section>

        <!-- Care plan and choosing between bespoke and Slate -->
        <section class="mk-wrap choose" aria-labelledby="c-h">
            <div class="care">
                <h2 id="c-h" class="sec-title">The care plan</h2>
                <p class="care-price"><b>{{ care }}</b> a month, from the day your site goes live.</p>
                <ul class="checks">
                    <li v-for="c in carePoints" :key="c">{{ c }}</li>
                </ul>
            </div>
            <div class="pick">
                <div class="pick-card dark">
                    <p class="pick-name">Bespoke</p>
                    <p class="pick-for">For you if you want something made to measure, and never want to edit it yourself.</p>
                    <p class="pick-price">{{ build }} build, then {{ care }}/month</p>
                    <NuxtLink to="/contact?about=bespoke" class="btn btn-lichen">Get a quote</NuxtLink>
                </div>
                <div class="pick-card">
                    <p class="pick-name">A Slate plan</p>
                    <p class="pick-for">For you if you want to make your own changes, whenever you like, from a simple editor.</p>
                    <p class="pick-price">From {{ formatPence(PLANS[0]!.monthly) }}/month, no build fee</p>
                    <NuxtLink to="/pricing" class="btn btn-ghost">See Slate plans</NuxtLink>
                </div>
            </div>
        </section>

        <MkFaq :items="faqs" title="Questions about bespoke websites" />

        <section class="end">
            <div class="grid-bg" aria-hidden="true" />
            <div class="mk-wrap end-in">
                <h2>Let’s talk about your website.</h2>
                <p>Tell us what you have in mind. We’ll come back with ideas, a fixed price and a launch date.</p>
                <NuxtLink to="/contact?about=bespoke" class="btn btn-lichen btn-xl">Get a quote</NuxtLink>
            </div>
        </section>
    </div>
</template>

<style scoped>
.bs { --ink: #161a24; --ink-2: #1f2432; }
.eyebrow { align-items: center; color: var(--lichen); display: inline-flex; font-size: 14px; font-weight: 700; gap: 10px; letter-spacing: .12em; margin: 0; text-transform: uppercase; }
.dot { background: var(--lichen); border-radius: 50%; box-shadow: 0 0 0 5px rgb(232 163 58 / 18%); height: 8px; width: 8px; }
.sec-title { font-size: clamp(30px, 3.6vw, 44px); font-weight: 900; letter-spacing: -.04em; line-height: 1.05; margin: 0 0 36px; }

/* Hero */
.hero { background: var(--ink); color: var(--white); overflow: hidden; position: relative; }
.grid-bg { background-image: linear-gradient(rgb(255 255 255 / 5%) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 5%) 1px, transparent 1px); background-size: 48px 48px; inset: 0; -webkit-mask-image: radial-gradient(ellipse 80% 90% at 70% 40%, #000 30%, transparent 85%); mask-image: radial-gradient(ellipse 80% 90% at 70% 40%, #000 30%, transparent 85%); position: absolute; }
.hero-in { align-items: center; display: grid; gap: 56px; grid-template-columns: minmax(0, 1.35fr) minmax(0, .85fr); padding-bottom: 104px; padding-top: 96px; position: relative; }
.hero-words { display: flex; flex-direction: column; gap: 24px; }
h1 { font-size: clamp(42px, 5.8vw, 76px); font-weight: 900; letter-spacing: -.05em; line-height: .98; margin: 0; }
.lead { color: #c9cedb; font-size: 20px; line-height: 1.6; margin: 0; max-width: 34em; }
.ctas { align-items: center; display: flex; flex-wrap: wrap; gap: 24px; margin-top: 6px; }
.ghost { color: var(--white); font-weight: 700; text-decoration: none; }
.ghost:hover { color: var(--lichen); }

/* The price ticket */
.ticket { background: linear-gradient(160deg, #262c3c, #1b202c); border: 1px solid rgb(255 255 255 / 10%); border-radius: 18px; box-shadow: 0 30px 80px rgb(0 0 0 / 45%); padding: 30px 30px 28px; position: relative; transform: rotate(1.2deg); }
.tag { background: var(--lichen); border-radius: 999px; color: var(--quarry); font-size: 12.5px; font-weight: 800; left: 26px; letter-spacing: .03em; padding: 5px 12px; position: absolute; text-transform: uppercase; top: -14px; }
.t-label { color: #9aa1b2; font-size: 14px; font-weight: 600; letter-spacing: .04em; margin: 10px 0 6px; text-transform: uppercase; }
.t-price { align-items: baseline; display: flex; flex-wrap: wrap; gap: 14px; margin: 0; }
.t-price s { color: #8a90a0; font-size: 26px; font-weight: 700; text-decoration-color: var(--lichen); text-decoration-thickness: 3px; }
.t-price b { color: var(--white); font-size: 60px; font-weight: 900; letter-spacing: -.05em; line-height: 1; }
.t-price.small b { font-size: 40px; }
.t-price span { color: #9aa1b2; font-size: 17px; }
.t-small { color: #b4b9c6; font-size: 15px; line-height: 1.5; margin: 8px 0 0; }
.ticket hr { border: 0; border-top: 1px dashed rgb(255 255 255 / 18%); margin: 24px 0 14px; }

/* Statement */
.statement { display: grid; gap: 48px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); padding-bottom: 72px; padding-top: 96px; }
.statement .big { font-size: clamp(30px, 3.8vw, 48px); font-weight: 900; letter-spacing: -.045em; line-height: 1.05; margin: 0; }
.statement .body { color: var(--text-body); font-size: 19px; line-height: 1.7; margin: 0; }

/* Numbered list */
.builds { padding-bottom: 96px; }
.numbered { display: grid; gap: 0; grid-template-columns: repeat(2, minmax(0, 1fr)); list-style: none; margin: 0; padding: 0; }
.numbered li { border-top: 1px solid var(--line); display: flex; gap: 22px; padding: 30px 32px 34px 0; }
.num { color: var(--lichen-edge); font-size: 15px; font-variant-numeric: tabular-nums; font-weight: 800; padding-top: 6px; }
.numbered h3 { font-size: 23px; font-weight: 800; letter-spacing: -.02em; margin: 0 0 8px; }
.numbered p { color: var(--text-body); font-size: 17px; line-height: 1.6; margin: 0; }

/* Steps */
.how { background: var(--paper); border-bottom: 1px solid var(--line-soft); border-top: 1px solid var(--line-soft); padding: 96px 0; }
.steps { counter-reset: s; display: grid; gap: 28px; grid-template-columns: repeat(4, minmax(0, 1fr)); list-style: none; margin: 0; padding: 0; position: relative; }
.steps::before { background: repeating-linear-gradient(90deg, var(--split) 0 6px, transparent 6px 12px); content: ''; height: 2px; left: 22px; position: absolute; right: 22px; top: 21px; }
.steps li { position: relative; }
.step-n { align-items: center; background: var(--quarry); border: 4px solid var(--paper); border-radius: 50%; box-sizing: content-box; color: var(--white); display: flex; font-weight: 800; height: 36px; justify-content: center; margin: 0 0 20px -4px; width: 36px; }
.steps li:last-child .step-n { background: var(--lichen); color: var(--quarry); }
.steps h3 { font-size: 20px; font-weight: 800; margin: 0 0 8px; }
.steps p { color: var(--text-body); font-size: 16px; line-height: 1.6; margin: 0; }

/* Care plan and choosing */
.choose { align-items: start; display: grid; gap: 56px; grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr); padding-bottom: 96px; padding-top: 96px; }
.care-price { font-size: 19px; margin: -20px 0 22px; }
.care-price b { font-size: 30px; font-weight: 900; letter-spacing: -.03em; }
.checks { display: flex; flex-direction: column; gap: 14px; list-style: none; margin: 0; padding: 0; }
.checks li { color: var(--text-body); font-size: 17px; padding-left: 32px; position: relative; }
.checks li::before { border-bottom: 2.5px solid var(--ok); border-left: 2.5px solid var(--ok); content: ''; height: 6px; left: 4px; position: absolute; top: 6px; transform: rotate(-45deg); width: 12px; }
.pick { display: grid; gap: 18px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.pick-card { border: 1px solid var(--line); border-radius: 16px; display: flex; flex-direction: column; gap: 12px; padding: 28px; }
.pick-card.dark { background: var(--ink); border-color: var(--ink); color: var(--white); }
.pick-name { font-size: 24px; font-weight: 900; letter-spacing: -.03em; margin: 0; }
.pick-for { color: var(--text-body); flex: 1; font-size: 16px; line-height: 1.6; margin: 0; }
.dark .pick-for { color: #c9cedb; }
.pick-price { font-size: 15px; font-weight: 700; margin: 0 0 6px; }
.pick-card .btn { align-self: flex-start; }

/* Closing */
.end { background: var(--ink); color: var(--white); overflow: hidden; position: relative; }
.end .grid-bg { -webkit-mask-image: radial-gradient(ellipse 60% 90% at 50% 50%, #000 20%, transparent 80%); mask-image: radial-gradient(ellipse 60% 90% at 50% 50%, #000 20%, transparent 80%); }
.end-in { align-items: center; display: flex; flex-direction: column; gap: 18px; padding-bottom: 104px; padding-top: 104px; position: relative; text-align: center; }
.end h2 { font-size: clamp(34px, 4.6vw, 58px); font-weight: 900; letter-spacing: -.045em; line-height: 1; margin: 0; }
.end p { color: #c9cedb; font-size: 19px; margin: 0 0 10px; max-width: 32em; }

@media (max-width: 900px) {
    .hero-in, .statement, .choose { grid-template-columns: minmax(0, 1fr); }
    .hero-in { gap: 44px; padding-bottom: 72px; padding-top: 64px; }
    .ticket { transform: none; }
    .steps { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: 40px; }
    .steps::before { display: none; }
    .statement { gap: 20px; padding-top: 72px; }
}
@media (max-width: 640px) {
    .numbered, .steps, .pick { grid-template-columns: minmax(0, 1fr); }
    .numbered li { padding-right: 0; }
    .t-price b { font-size: 52px; }
}
</style>
