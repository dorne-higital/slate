import { cleanTheme, SITE_FONTS, THEME_PRESETS } from './siteTheme'

/**
 * The "Get started" application (slatecms.co.uk/get-started): businesses apply, Dan vets them and builds the site.
 * The same checks run in the browser (step by step) and on the server (all at once).
 */
export interface Application {
    name: string
    email: string
    phone: string
    business: string
    /** A BUSINESS_TYPES key (or an older SECTORS slug), or 'other' */
    sector: string
    /** Their own words when sector is 'other' */
    sectorOther: string
    town: string
    website: string
    about: string
    pages: string[]
    /** Do they have a domain: 'have' | 'want' | 'unsure' */
    domain: string
    domainName: string
    /** A plan key, or 'unsure' */
    plan: string
    extra: string
    /** A THEME_PRESETS name, 'custom' (tweaked), or 'unsure' */
    palette: string
    /** Their colours, fonts and button shape (only these keys, checked) */
    theme: Pick<SiteTheme, 'primary' | 'accent' | 'dark' | 'soft' | 'headingFont' | 'bodyFont' | 'corners'>
    /** Colours they'd like, in their words */
    colours: string
    /** Do they have a logo: 'yes' | 'no' | '' */
    logo: string
    // From the enquiry chat on slatecms.co.uk (empty or missing on Get started applications)
    /** What they need, e.g. "A new website" */
    need?: string
    /** Roughly how many pages, in their words */
    pageCount?: string
    budget?: string
    /** When they'd like it */
    timing?: string
    /** The demo site they pressed Make it yours on (its slug), checked against the showcase list */
    demo?: string
}

/** Answers to "Do you have a domain?" (an object, not a list: see the note on APPLICATION_PAGES) */
export const APPLICATION_DOMAIN_LABELS: Record<string, string> = {
    have: 'I already have one',
    want: 'I’d like you to get one (costs extra)',
    unsure: 'Not sure yet'
}

const text = (v: unknown, n: number) => typeof v === 'string' ? v.trim().slice(0, n) : ''
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Tidies whatever a browser sent into an Application (unknown fields dropped, lengths capped). */
function tidy(input: unknown): Application {
    const i = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    return {
        name: text(i.name, 120),
        email: text(i.email, 200).toLowerCase(),
        phone: text(i.phone, 40),
        business: text(i.business, 160),
        sector: text(i.sector, 60),
        sectorOther: text(i.sectorOther, 80),
        town: text(i.town, 120),
        website: text(i.website, 300),
        about: text(i.about, 2000),
        pages: Array.isArray(i.pages) ? [...new Set(i.pages.filter((p): p is string => typeof p === 'string' && APPLICATION_PAGES.includes(p)))] : [],
        domain: text(i.domain, 20),
        domainName: text(i.domainName, 200).toLowerCase(),
        plan: text(i.plan, 20),
        extra: text(i.extra, 2000),
        palette: text(i.palette, 60) || 'unsure',
        theme: lookTheme(i.theme),
        colours: text(i.colours, 300),
        logo: text(i.logo, 10),
        need: text(i.need, 200),
        pageCount: text(i.pageCount, 60),
        budget: text(i.budget, 60),
        timing: text(i.timing, 120)
    }
}

/**
 * The enquiry chat on slatecms.co.uk (the guides site's "Project enquiry" form) as an application, so it lands in
 * Admin → Applications like any other. Answers come keyed by question label; anything not asked stays at "not sure".
 */
export function applicationFromEnquiry(byLabel: Record<string, string>): Application {
    const entries = Object.entries(byLabel)
    const find = (re: RegExp, not?: RegExp) => entries.find(([k]) => re.test(k) && !(not?.test(k)))?.[1] ?? ''
    const name = find(/name/i, /business/i)
    return tidy({
        name,
        email: find(/e-?mail/i),
        phone: find(/phone/i),
        business: find(/business name|company/i) || name,
        about: find(/business do|what do you do/i),
        need: find(/what do you need/i),
        pageCount: find(/pages/i),
        budget: find(/budget/i),
        timing: find(/when/i),
        extra: find(/anything else/i),
        sector: 'other',
        domain: 'unsure',
        plan: 'unsure'
    })
}

const LOOK_KEYS = ['primary', 'accent', 'dark', 'soft', 'headingFont', 'bodyFont', 'corners'] as const
/** The look choices from the form: valid colours, fonts from Slate's list, a known button shape. Nothing else. */
function lookTheme(input: unknown): Application['theme'] {
    const t = cleanTheme(input)
    const out: Application['theme'] = {}
    for (const k of LOOK_KEYS) {
        const v = t[k]
        if (v === undefined) continue
        if ((k === 'headingFont' || k === 'bodyFont') && !SITE_FONTS.some(f => f.name === v)) continue
        ;(out as Record<string, unknown>)[k] = v
    }
    return out
}

/** What's wrong with one step (1 you, 2 your business, 3 your site, 4 look and feel), or null when it's fine. */
export function checkApplicationStep(step: number, input: unknown): string | null {
    const a = tidy(input)
    if (step === 1) {
        if (!a.name) return 'Enter your name.'
        if (!EMAIL.test(a.email)) return 'Enter your email address, like name@business.co.uk.'
    }
    if (step === 2) {
        if (!a.business) return 'Enter your business name.'
        if (!a.sector) return 'Choose the kind of business.'
        if (a.sector === 'other' && !a.sectorOther) return 'Tell us what kind of business it is.'
        if (!a.town) return 'Enter the town or area you work in.'
        if (!a.about) return 'Tell us a little about what you do.'
    }
    if (step === 3) {
        if (!a.pages.length) return 'Choose at least one page.'
        if (!APPLICATION_DOMAIN_LABELS[a.domain]) return 'Choose an answer about your domain.'
        if (a.domain === 'have' && !a.domainName) return 'Enter the domain you have, like yourbusiness.co.uk.'
    }
    if (step === 4) {
        if (a.palette !== 'unsure' && a.palette !== 'custom' && !THEME_PRESETS.some(p => p.name === a.palette)) return 'Choose a look, or “Not sure yet”.'
        if (a.logo && a.logo !== 'yes' && a.logo !== 'no') return 'Choose an answer about your logo.'
    }
    return null
}

/** Every step at once (the server's check): the tidy application, or the first problem and its step. */
export function cleanApplication(input: unknown): { value: Application } | { error: string, step: number } {
    for (const step of [1, 2, 3, 4]) {
        const error = checkApplicationStep(step, input)
        if (error) return { error, step }
    }
    return { value: tidy(input) }
}

// Kept last: Nuxt's auto-import scanner drops exports that follow an exported array literal
export const APPLICATION_PAGES: string[] = ['Home', 'About', 'Services', 'Prices', 'Our work', 'Reviews', 'Team', 'FAQs', 'Blog', 'Contact', 'Bookings', 'Shop or menu']
