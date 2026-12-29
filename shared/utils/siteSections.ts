// Parts of the CMS a site can tuck away (sites.hidden_sections), so a builder isn't shown Food & drink.
// Hiding only tidies the sidebar and the block library: nothing is deleted, and the site owner can show them again in Settings.
import { businessLayout } from './businessTypes'
import { EVENT_BLOCKS } from './events'

export type SectionKey = 'blog' | 'projects' | 'events' | 'forms' | 'food'

/** Kinds of business that serve food and drink (keys from BUSINESS_TYPES) */
const FOOD = ['cafe', 'restaurant-or-takeaway', 'pub-or-bar', 'bakery', 'butcher-or-deli']
/** Kinds of business that run classes, sessions or events */
const EVENTS = ['yoga-or-pilates', 'personal-trainer', 'pub-or-bar', 'wedding-or-events']
/** Kinds of business that show off finished work */
const WORK = ['wedding-or-events']

/** Which sections a new site for this kind of business starts with hidden */
export function defaultHiddenSections(businessKey: string): SectionKey[] {
    const layout = businessLayout(businessKey)
    const food = layout === 'food' || FOOD.includes(businessKey)
    const work = !food && (layout === 'trade' || layout === 'studio' || WORK.includes(businessKey))
    const events = layout === 'club' || EVENTS.includes(businessKey)
    return [...(work ? [] : ['projects' as const]), ...(events ? [] : ['events' as const]), ...(food ? [] : ['food' as const])]
}

/** For sites made from a layout alone (sign-up, "New site"): Food & drink only on the food and shop layouts */
export const hiddenForLayout = (layout: string | undefined): SectionKey[] => (layout === 'food' || layout === 'shop' ? [] : ['food'])

/** A site's hidden sections from what was sent: known keys only, once each */
export function cleanHiddenSections(v: unknown): SectionKey[] {
    const keys = OPTIONAL_SECTIONS.map(s => s.key)
    return [...new Set(Array.isArray(v) ? v.filter((x): x is SectionKey => keys.includes(x)) : [])]
}

/** Whether a block type belongs in the block library, given the site's hidden sections */
export function blockShown(type: string, hidden: string[]): boolean {
    return !OPTIONAL_SECTIONS.some(s => hidden.includes(s.key) && s.blocks.includes(type))
}

// Kept last: Nuxt's auto-import scanner drops exports that follow an exported array literal
export const OPTIONAL_SECTIONS: { key: SectionKey, label: string, desc: string, about: string, goodFor: string, blocks: string[] }[] = [
    {
        key: 'blog', label: 'Blog', desc: 'News and posts',
        about: 'Write news, updates and articles. Each post gets its own page under /blog, and the Latest posts block shows the newest ones on any page.',
        goodFor: 'sharing news, tips and recent jobs, which also helps you show up in Google',
        blocks: ['latestPosts']
    },
    {
        key: 'projects', label: 'Projects', desc: 'Case studies of your work',
        about: 'Show off finished work. Each project gets its own page with photos and details, and the Projects block shows them as cards.',
        goodFor: 'trades, builders, designers and anyone whose work sells itself',
        blocks: ['projects']
    },
    {
        key: 'events', label: 'Events', desc: 'Classes, sessions and one-off events, with places and enquiries',
        about: 'Add classes, sessions and one-off events. Each gets its own page where people pick a date and register their interest, with places counted for you. Five event blocks show them as a list, cards, a calendar or a timetable.',
        goodFor: 'clubs, classes, play sessions, venues, pubs and community groups',
        blocks: EVENT_BLOCKS
    },
    {
        key: 'forms', label: 'Forms', desc: 'Contact and quote forms, and their replies',
        about: 'Build contact, quote and booking forms, and read what people send. Replies are emailed to you and kept here.',
        goodFor: 'almost every site. Only hide it if you take enquiries somewhere else',
        blocks: ['form']
    },
    {
        key: 'food', label: 'Food & drink', desc: 'Menus with prices and allergens',
        about: 'Keep food and drink menus with prices, dietary labels and allergens in one place. The Menu block shows them on your pages, and changes show everywhere at once.',
        goodFor: 'cafés, restaurants, pubs, bakeries and delis',
        blocks: ['foodMenu']
    }
]
