<script setup lang="ts">
definePageMeta({ layout: 'marketing', middleware: 'marketing' })
const endings = DOMAIN_TLDS.map(t => `.${t}`).join(', ')
const sections = [
    { eyebrow: 'A new domain', title: 'Tell us the name, we do the rest', text: `Need a domain? Tell us the one you’d like and we register it for you, connect it to your site and set up HTTPS. New domains cost extra, on top of your plan. Available endings: ${endings}.`, points: [`Costs extra: from ${formatPence(Math.min(...Object.values(DOMAIN_PRICES)))} a year, confirmed before we buy`, 'The first year free on yearly Business and Studio plans (.co.uk, .uk or .org.uk)', 'Renews every year while your plan is active', 'No DNS settings to touch'] },
    { eyebrow: 'Already have one?', title: 'Keep your domain where it is', text: 'If you already own a domain, keep it with whoever you bought it from. Slate shows you exactly which records to add, checks them for you, and tells you the moment it’s working.', points: ['Step-by-step instructions for your provider', 'HTTPS certificates set up and renewed for you', 'Works with or without “www”'], image: '/help-img/domains-connect.png', imageAlt: 'The Domains screen, connecting a domain you already own' },
    { eyebrow: 'Email', title: 'hello@yourbusiness.co.uk, into the inbox you already use', text: 'Domains bought through Slate include free email forwarding, switched on for you: anything sent to your domain, like hello@ or bookings@, arrives in the inbox you sign in with. Confirm one email and it’s working. Send it somewhere else, or add more addresses, whenever you like.', points: ['Switched on for you when you buy the domain', 'Addresses like hello@, bookings@ and accounts@', 'No extra mailbox to check or pay for', 'Change where they go at any time'] }
]
const faqs: FaqItem[] = [
    { q: 'Do I have to buy a domain through Slate?', a: 'No. You can connect a domain you already own, wherever it’s registered. Or tell us the one you’d like and we’ll register it for you, so there’s nothing to set up.' },
    { q: 'How do I set up an email address?', a: 'We do it for you when we register your domain: everything sent to it goes to the email you sign in with. You’ll get one email from Cloudflare to confirm; press its link and it’s working. To change where it goes or add addresses, open Domains and press Email forwarding. Full steps are in our help centre under “Set up email forwarding”.' },
    { q: 'Can I reply from my business address?', a: 'Forwarding brings messages into your existing inbox. To reply from your business address, most email providers, including Gmail, let you add it as a “send mail as” address.' },
    { q: 'What happens to my domain if I leave Slate?', a: 'It’s yours. You can move it to another registrar, and we’ll give you what you need to transfer it.' },
    { q: 'Is my site secure?', a: 'Yes. Every address, free or your own, is served over HTTPS, and the certificates renew automatically.' }
]
</script>

<template>
    <MkFeaturePage
        path="/features/domains-and-email"
        eyebrow="Domains and email"
        lead="We register a new domain for you, or connect one you already own. HTTPS is set up for you, and free email forwarding means hello@yourbusiness.co.uk lands in the inbox you already use."
        video="domains"
        video-caption="Buying a domain and adding an email address."
        :sections="sections"
        :faqs="faqs"
    />
</template>
