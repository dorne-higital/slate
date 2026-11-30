/**
 * The "Get started" application (slatecms.co.uk/get-started): businesses apply, Dan vets them and builds the site.
 * The same checks run in the browser (step by step) and on the server (all at once).
 */
export interface Application {
    name: string
    email: string
    phone: string
    business: string
    /** A SECTORS slug, or 'other' */
    sector: string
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
}

/** Answers to "Do you have a domain?" (an object, not a list: see the note on APPLICATION_PAGES) */
export const APPLICATION_DOMAIN_LABELS: Record<string, string> = {
    have: 'I already have one',
    want: 'I’d like to buy one',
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
        town: text(i.town, 120),
        website: text(i.website, 300),
        about: text(i.about, 2000),
        pages: Array.isArray(i.pages) ? [...new Set(i.pages.filter((p): p is string => typeof p === 'string' && APPLICATION_PAGES.includes(p)))] : [],
        domain: text(i.domain, 20),
        domainName: text(i.domainName, 200).toLowerCase(),
        plan: text(i.plan, 20),
        extra: text(i.extra, 2000)
    }
}

/** What's wrong with one step (1 you, 2 your business, 3 your site), or null when it's fine. */
export function checkApplicationStep(step: number, input: unknown): string | null {
    const a = tidy(input)
    if (step === 1) {
        if (!a.name) return 'Enter your name.'
        if (!EMAIL.test(a.email)) return 'Enter your email address, like name@business.co.uk.'
    }
    if (step === 2) {
        if (!a.business) return 'Enter your business name.'
        if (!a.sector) return 'Choose the kind of business.'
        if (!a.town) return 'Enter the town or area you work in.'
        if (!a.about) return 'Tell us a little about what you do.'
    }
    if (step === 3) {
        if (!a.pages.length) return 'Choose at least one page.'
        if (!APPLICATION_DOMAIN_LABELS[a.domain]) return 'Choose an answer about your domain.'
        if (a.domain === 'have' && !a.domainName) return 'Enter the domain you have, like yourbusiness.co.uk.'
    }
    return null
}

/** Every step at once (the server's check): the tidy application, or the first problem and its step. */
export function cleanApplication(input: unknown): { value: Application } | { error: string, step: number } {
    for (const step of [1, 2, 3]) {
        const error = checkApplicationStep(step, input)
        if (error) return { error, step }
    }
    return { value: tidy(input) }
}

// Kept last: Nuxt's auto-import scanner drops exports that follow an exported array literal
export const APPLICATION_PAGES: string[] = ['Home', 'About', 'Services', 'Prices', 'Our work', 'Reviews', 'Team', 'FAQs', 'Blog', 'Contact', 'Bookings', 'Shop or menu']
