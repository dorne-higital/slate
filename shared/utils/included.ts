import type { SiteIntegrations } from '../types'

// What a client's agreement includes, set for each client in Admin › Clients (billing_accounts.included).
// There are no plan tiers: new clients and trials start from the defaults (Admin › Clients › Defaults).

export interface Included {
    /** Websites included for whoever pays */
    sites: number
    pagesPerSite: number
    formsPerSite: number
    /** People on a site, counting unused invitations */
    peoplePerSite: number
    /** Uploaded images and files, across all the sites this person pays for */
    storageGB: number
    blog: boolean
    /** Food and drink menus (the Food & drink section and Menu block) */
    foodMenus: boolean
    /** Every integration, or just analytics, search and WhatsApp */
    integrations: 'all' | 'basic'
    /** Customers can make an account on the site to see and cancel their bookings. Only Slate turns this on */
    customerAccounts: boolean
}

const GB = 1024 ** 3

/** Where a client starts until Slate changes it: what Business used to give */
export const DEFAULT_INCLUDED: Included = { sites: 1, pagesPerSite: 20, formsPerSite: 20, peoplePerSite: 5, storageGB: 25, blog: true, foodMenus: true, integrations: 'all', customerAccounts: false }

/** Slate's own sites and platform admins: no bill, generous limits */
export const COMPED_INCLUDED: Included = { sites: 1000, pagesPerSite: 1000, formsPerSite: 100, peoplePerSite: 100, storageGB: 100, blog: true, foodMenus: true, integrations: 'all', customerAccounts: true }

const MAX: Record<'sites' | 'pagesPerSite' | 'formsPerSite' | 'peoplePerSite' | 'storageGB', number> = { sites: 100, pagesPerSite: 1000, formsPerSite: 100, peoplePerSite: 100, storageGB: 500 }

/** What an admin sends, made safe: whole numbers in range, true or false switches; anything missing comes from the fallback */
export function cleanIncluded(body: unknown, fallback: Included = DEFAULT_INCLUDED): Included {
    const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
    const num = (k: keyof typeof MAX) => {
        const n = Math.round(Number(b[k]))
        return b[k] === undefined || b[k] === null || b[k] === '' || !Number.isFinite(n) ? fallback[k] : Math.min(MAX[k], Math.max(1, n))
    }
    const bool = (k: 'blog' | 'foodMenus' | 'customerAccounts') => typeof b[k] === 'boolean' ? b[k] as boolean : fallback[k]
    return {
        sites: num('sites'),
        pagesPerSite: num('pagesPerSite'),
        formsPerSite: num('formsPerSite'),
        peoplePerSite: num('peoplePerSite'),
        storageGB: num('storageGB'),
        blog: bool('blog'),
        foodMenus: bool('foodMenus'),
        integrations: b.integrations === 'all' || b.integrations === 'basic' ? b.integrations : fallback.integrations,
        customerAccounts: bool('customerAccounts')
    }
}

/** The old Starter, Business and Studio limits, with bought page packs and extra sites, for copying clients across once */
export function includedFromTier(plan: string | null, packs: number, extraSites: number): Included {
    if (plan === 'starter') return { sites: 1, pagesPerSite: 5, formsPerSite: 1, peoplePerSite: 1, storageGB: 5, blog: false, foodMenus: false, integrations: 'basic', customerAccounts: false }
    if (plan === 'business') return { ...DEFAULT_INCLUDED, pagesPerSite: 20 + 10 * Math.max(0, packs) }
    if (plan === 'studio') return { sites: 5 + Math.max(0, extraSites), pagesPerSite: 100, formsPerSite: 20, peoplePerSite: 10, storageGB: 50, blog: true, foodMenus: true, integrations: 'all', customerAccounts: false }
    return { ...DEFAULT_INCLUDED }
}

export const storageBytes = (i: Included) => i.storageGB * GB
export const integrationAllowed = (i: Included, key: keyof SiteIntegrations) => i.integrations === 'all' || BASIC_INTEGRATIONS.includes(key)
/** Webhooks, chat alerts and email lists come with every integration */
export const connectionsAllowed = (i: Included) => i.integrations === 'all'

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** What's included, in plain words for the client's Billing page, with what they use beside the allowances */
export function includedRows(i: Included, used: Partial<Record<'pages' | 'forms' | 'people' | 'storageBytes' | 'sites', number>> = {}) {
    const u = (v: number | undefined, text = (x: number) => String(x)) => v === undefined ? '' : ` (${text(v)} used)`
    const gb = (b: number) => `${(b / GB).toFixed(b < GB ? 2 : 1)} GB`
    return [
        `${n(i.pagesPerSite, 'page', 'pages')}${u(used.pages)}`,
        `${n(i.formsPerSite, 'form', 'forms')}${u(used.forms)}`,
        i.peoplePerSite === 1 ? 'Just you can edit' : `${i.peoplePerSite} people who can edit${u(used.people)}`,
        `${i.storageGB} GB of images and files${u(used.storageBytes, gb)}`,
        ...(i.sites > 1 ? [`${i.sites} websites${u(used.sites)}`] : []),
        ...(i.blog ? ['Blog'] : []),
        ...(i.foodMenus ? ['Food and drink menus'] : []),
        i.integrations === 'all' ? 'All integrations' : 'Analytics, search and WhatsApp',
        ...(i.customerAccounts ? ['Customer accounts'] : [])
    ]
}

/** The integrations a client without every integration still gets */
export const BASIC_INTEGRATIONS: (keyof SiteIntegrations)[] = ['ga4', 'plausible', 'whatsapp', 'googleVerify', 'bingVerify', 'stats']

/** The admin form for what's included, in order */
export const INCLUDED_FIELDS: { key: keyof Included, label: string, kind: 'number' | 'switch' | 'integrations' }[] = [
    { key: 'pagesPerSite', label: 'Pages', kind: 'number' },
    { key: 'formsPerSite', label: 'Forms', kind: 'number' },
    { key: 'peoplePerSite', label: 'People who can edit', kind: 'number' },
    { key: 'storageGB', label: 'Images and files (GB)', kind: 'number' },
    { key: 'sites', label: 'Websites', kind: 'number' },
    { key: 'blog', label: 'Blog', kind: 'switch' },
    { key: 'foodMenus', label: 'Food and drink menus', kind: 'switch' },
    { key: 'integrations', label: 'Every integration', kind: 'integrations' },
    { key: 'customerAccounts', label: 'Customer accounts', kind: 'switch' }
]
