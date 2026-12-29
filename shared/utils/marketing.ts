/**
 * Every page of Slate's own site (the enquiry landing page, guides, help, privacy and terms), in one place.
 * The sitemap and each page's SEO tags read from here, so a page's title and description are only ever written once.
 */
export type MarketingSection = 'home' | 'guides' | 'company' | 'legal'

export interface MarketingPage {
    path: string
    /** <title>: at most 60 characters */
    title: string
    /** Meta description: 120 to 160 characters */
    description: string
    h1: string
    section: MarketingSection
    /** Short name for menus and breadcrumbs */
    navLabel?: string
    /** Share image, 1200×630, under /og/ */
    image: string
}

const page = (p: Omit<MarketingPage, 'image'> & { image?: string }): MarketingPage => ({
    ...p,
    image: p.image ?? `/og/${p.path === '/' ? 'home' : p.path.slice(1).replace(/\//g, '-')}.png`
})

export const MARKETING_SITE = 'https://slatecms.co.uk'

export function marketingPage(path: string): MarketingPage {
    const found = MARKETING_PAGES.find(p => p.path === path)
    if (!found) throw new Error(`No marketing page for ${path}`)
    return found
}

export const marketingSections = (section: MarketingSection) => MARKETING_PAGES.filter(p => p.section === section)

// Kept last: Nuxt's auto-import scanner drops exports that follow an exported array literal
export const MARKETING_PAGES: MarketingPage[] = [
    page({
        path: '/', section: 'home', navLabel: 'Home',
        title: 'Slate: website builder for UK small businesses',
        description: 'Tell us about your business and we build your website with you. Then run it all in one place: domain, email, forms, blog and SEO. Made in the UK.',
        h1: 'Your business website, built and run from one place'
    }),

    page({
        path: '/guides', section: 'guides', navLabel: 'Guides',
        title: 'Guides: running a small business website | Slate',
        description: 'Plain-English guides to getting your business on Google, what to put on your website, moving from Wix, and the website rules UK small businesses need to follow.',
        h1: 'Guides for running your website'
    }),

    page({
        path: '/help', section: 'company', navLabel: 'Help',
        title: 'Help: how to use Slate, step by step',
        description: 'Short how-to guides for every part of Slate: adding pages, moving blocks, changing colours, forms, domains, email, SEO and more, with pictures of each step.',
        h1: 'How can we help?'
    }),

    page({
        path: '/privacy', section: 'legal', navLabel: 'Privacy',
        title: 'Privacy policy | Slate',
        description: 'How Slate collects, uses and protects personal information for account holders and for visitors to sites built with Slate, under UK GDPR and the DPA 2018.',
        h1: 'Privacy policy'
    }),

    page({
        path: '/terms', section: 'legal', navLabel: 'Terms',
        title: 'Terms of service | Slate',
        description: 'The terms for using Slate: your account, plans and payments, free trials, cancelling, what you can publish, your content, and who is responsible for what.',
        h1: 'Terms of service'
    })
]
