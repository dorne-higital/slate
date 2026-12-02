<script setup lang="ts">
definePageMeta({ layout: 'marketing', middleware: 'marketing' })
const sections = [
    { eyebrow: 'Your look', title: 'Colours, fonts and logo, set once', text: 'Pick a ready-made colour set or your own colours, choose fonts for headings and text, and upload your logo. Every block follows them, so pages always match and a change shows everywhere at once.', points: ['Hundreds of Google Fonts, with bold or regular headings', 'Square, soft or round corners, and how buttons and menus are written', 'A second logo for dark headers and footers, and your own browser tab icon', 'A light or dark site'], image: '/help-img/theme.png', imageAlt: 'The Theme screen: colour sets, logo, colours and fonts, with a live preview' },
    { eyebrow: 'Photo heroes', title: 'Open with your best photo', text: 'Put your words over a full-width photo, as tall as the screen if you like. Choose how strong the overlay is, what colour it is and where it sits, so the words stay easy to read on any picture.', points: ['Overlay from none to very strong, in black or one of your colours', 'Even across the photo, behind the words, or along the bottom', 'A straight, pointed or slanted bottom edge, for photos and coloured page headers'], image: '/help-img/editor-hero.png', imageAlt: 'A hero block with words over a photo, and its overlay settings beside it' },
    { eyebrow: 'Headers', title: 'A header that suits your site', text: 'Logo on the left or in the middle, or a wide menu for sites with lots of pages. Let it sit over your first photo, stay at the top as people scroll, or turn to frosted glass.', points: ['Standard, centred and mega menu styles', 'Over the first section, with light or dark text', 'Sticky, frosted glass, and your social links'], image: '/help-img/layout.png', imageAlt: 'The Layout screen, with header and footer styles and a preview' },
    { eyebrow: 'Footers', title: 'Three footers to choose from', text: 'A single row of links, columns of links, or “Find us, links and hours”: your address, your links and an opening hours table side by side, filled in from your business details.', points: ['Your colours, or a dark or coloured band', 'Address, phone, email and hours from Settings', 'Social links and your own footer logo'], image: '/help-img/site-footer.png', imageAlt: 'A site’s footer with the address, phone, email and an opening hours table' }
]
const grid = {
    title: 'And the finishing touches',
    text: 'The small things that make a site feel looked after.',
    items: [
        { icon: 'star', title: 'Formatted text', text: 'Headings, bold, italics, lists and links typed straight into any text box.' },
        { icon: 'leaf', title: 'Section backgrounds', text: 'Give any block a soft, dark or coloured background, more or less space, and a fade-in.' },
        { icon: 'phone', title: 'Right on phones', text: 'Every block is made to fit small screens. Preview desktop, tablet and phone as you edit.' }
    ]
}
const faqs: FaqItem[] = [
    { q: 'Can I match my existing branding?', a: 'Yes. Type in your own colours, choose the fonts closest to your brand from Google Fonts, and upload your logo, including a white version for dark backgrounds.' },
    { q: 'Do I need a designer?', a: 'No. The blocks are designed to look right together with your colours and fonts, and we set up your look with you when we build your site.' },
    { q: 'What if the words are hard to read over my photo?', a: 'Turn up the overlay on the hero. You can make it stronger, change its colour, or have it gather behind the words or along the bottom of the photo.' },
    { q: 'Can I change the look later?', a: 'Any time. Change your colours, fonts, header or footer and every page updates at once.' }
]
</script>

<template>
    <MkFeaturePage
        path="/features/design"
        eyebrow="Design and your look"
        lead="Your colours, fonts and logo on every page, full-width photo heroes, and headers and footers to suit your business. Set it once and every page follows."
        video="design"
        video-caption="Changing the look of a site."
        :sections="sections"
        :grid="grid"
        :faqs="faqs"
    />
</template>
