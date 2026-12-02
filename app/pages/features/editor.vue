<script setup lang="ts">
definePageMeta({ layout: 'marketing', middleware: 'marketing' })
const sections = [
    { eyebrow: 'Blocks', title: 'Pick a block, type into it, done', text: 'Every page is a stack of ready-made blocks. Add a hero, a list of services, a gallery or a contact form, then click any of them to change the words and pictures. Drag to put them in a different order.', points: [`${BLOCK_TYPES.length} blocks, from heroes and galleries to reviews, food menus, opening hours and maps`, 'Preview every page on desktop, tablet and phone', 'Every block can have its own background, spacing and fade-in'], video: 'editor', videoCaption: 'Adding, editing and reordering blocks.' },
    { eyebrow: 'Writing', title: 'Headings, bold and links, typed straight in', text: 'Text boxes work like a word processor. Add a heading, make a word bold, start a list or link to another page with the buttons above the text, and see it on the page as you type.', points: ['Headings, bold, italics, bullet and numbered lists', 'Links to your own pages, other sites, email or phone', 'Paste from a document and the formatting comes with it'], image: '/help-img/editor-formatting.png', imageAlt: 'A text box with formatting buttons, and the same text on the page with a heading, bold words and a list' },
    { eyebrow: 'Your details', title: 'Your phone, address and hours, set once', text: 'Add your business details in Settings and they appear wherever they’re needed: in the footer, in contact blocks and in the opening hours and map block. Change your hours once and every page is right.', points: ['Opening hours shown as a neat table, with a note like “closed bank holidays”', 'A map of your address, found by your business name', 'Google is told your address and when you’re open'], image: '/help-img/settings-business.png', imageAlt: 'Business details in Settings: phone, email, address and opening hours' },
    { eyebrow: 'Your look', title: 'Set your colours and fonts once', text: 'Choose your colours, fonts, corner style, header and footer for the whole site in one place. Every block follows them, so nothing looks out of place and a change shows everywhere at once.', points: ['Ready-made colour sets to start from, or your own', 'Hundreds of Google Fonts for headings and text', 'Header and footer styles, logo size and menu layout'] },
    { eyebrow: 'Safe to change', title: 'Change your mind as often as you like', text: 'Edits save as you go, but visitors only see them when you publish. Every publish is kept, so you can put any of the last 30 versions of a page back with one click.', points: ['Undo while you edit', 'Page history with who published what, and when', 'Drafts for new pages until you’re ready'], image: '/help-img/editor-history.png', imageAlt: 'Page history, listing each published version with who published it' },
    { eyebrow: 'Content', title: 'Blog, menus, portfolio and the pages people forget', text: 'Write blog posts with categories and schedule them for later. Keep food and drink menus with prices and allergens. Sort your pictures into a portfolio, and show your work as projects with their own pages. Design your own “page not found” and “we’re offline” pages too.', points: ['Blog posts with cover images, categories and scheduling', 'Food and drink menus with prices, allergens and dietary labels', 'A portfolio sorted into categories, with favourites for the home page', 'Project pages for case studies, and your own 404 and offline pages'] }
]
const grid = {
    title: 'Working on it together',
    text: 'Invite people to help, with the right level of access for each.',
    items: [
        { icon: 'people', title: 'Roles for everyone', text: 'Owners, admins, editors and viewers. Editors can change pages without touching billing or settings.' },
        { icon: 'lock', title: 'Each person has their own login', text: 'No shared passwords. Remove someone and their access goes with them.' },
        { icon: 'clock', title: 'See who changed what', text: 'Page history shows who published each version, so nothing is a mystery.' }
    ]
}
const faqs: FaqItem[] = [
    { q: 'Can I move blocks around after I’ve added them?', a: 'Yes. Drag any block up or down the page, copy it, or remove it. Nothing changes on your live site until you publish.' },
    { q: 'What if I publish something by mistake?', a: 'Open the page’s history, pick the version from before, and restore it. It goes back into your draft so you can check it, then publish again.' },
    { q: 'Can I make text bold or add headings?', a: 'Yes. Text boxes have buttons for headings, bold, italics, lists and links, and keyboard shortcuts like Ctrl or Cmd + B. What you see in the box is what appears on the page.' },
    { q: 'Can I use my own fonts and colours?', a: 'Yes. Use any colours you like, and choose from hundreds of Google Fonts for your headings and text.' },
    { q: 'Do I need a designer?', a: 'No. The blocks are designed to look right together with your colours and fonts. Start from a layout for your kind of business and change what you need.' }
]
</script>

<template>
    <MkFeaturePage
        path="/features/editor"
        eyebrow="Editor and blocks"
        lead="Build pages by adding ready-made blocks and typing into them. Set your colours and fonts once, publish when you’re ready, and go back to any earlier version."
        video="editor"
        video-caption="The page editor."
        :sections="sections"
        :grid="grid"
        :faqs="faqs"
    />
</template>
