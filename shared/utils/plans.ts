import type { AgreedPlan } from './billingPlan'

export type PlanKey = 'starter' | 'business' | 'studio'
export type BillingInterval = 'month' | 'year'

export interface PlanLimits {
    /** Sites included in the price */
    sites: number
    pagesPerSite: number
    formsPerSite: number
    /** People on a site, counting unused invitations */
    peoplePerSite: number
    /** Uploaded images and files, across all the sites this person pays for */
    storageBytes: number
    blog: boolean
    /** Food and drink menus (the Food & drink section and Menu block) */
    foodMenus: boolean
    /** Integrations allowed; 'all' or a list of keys */
    integrations: 'all' | (keyof SiteIntegrations)[]
    /** Extra sites beyond `sites` can be added for this much a month (pence); null = not available */
    extraSiteMonthly: number | null
    /** Can buy PAGE_PACKs of extra pages for a site */
    pagePacks: boolean
    support: 'Email' | 'Priority'
}

export interface PlanInfo {
    key: PlanKey
    name: string
    tagline: string
    /** Prices in pence */
    monthly: number
    yearly: number
    limits: PlanLimits
}

const GB = 1024 ** 3

export const PLANS: PlanInfo[] = [
    {
        key: 'starter', name: 'Starter', tagline: 'A simple site to get you online', monthly: 1500, yearly: 15000,
        limits: { sites: 1, pagesPerSite: 5, formsPerSite: 1, peoplePerSite: 1, storageBytes: 5 * GB, blog: false, foodMenus: false, integrations: ['ga4', 'plausible', 'whatsapp', 'googleVerify', 'bingVerify', 'stats'], extraSiteMonthly: null, pagePacks: false, support: 'Email' }
    },
    {
        key: 'business', name: 'Business', tagline: 'Everything to win more customers', monthly: 2900, yearly: 29000,
        limits: { sites: 1, pagesPerSite: 20, formsPerSite: 20, peoplePerSite: 5, storageBytes: 25 * GB, blog: true, foodMenus: true, integrations: 'all', extraSiteMonthly: null, pagePacks: true, support: 'Priority' }
    },
    {
        key: 'studio', name: 'Studio', tagline: 'For designers and agencies', monthly: 4900, yearly: 49000,
        limits: { sites: 5, pagesPerSite: 100, formsPerSite: 20, peoplePerSite: 10, storageBytes: 50 * GB, blog: true, foodMenus: true, integrations: 'all', extraSiteMonthly: 600, pagePacks: false, support: 'Priority' }
    }
]

/** An extra Studio site: £6 a month, or 10× that a year on yearly plans (same deal as the plans) */
export const EXTRA_SITE_LOOKUP = (interval: BillingInterval) => `slate_extra_site_${interval === 'month' ? 'monthly' : 'yearly'}`
export const extraSitePrice = (interval: BillingInterval) => interval === 'month' ? 600 : 6000

// Business: 10 more pages for one site, £5 a month or £50 a year (prices in pence).
// Nuxt's auto-import scanner drops the export straight after an object literal, so PAGE_PACK comes after the helpers
// (which only read it when called) and before a doc comment.
export const PAGE_PACK_LOOKUP = (interval: BillingInterval) => `slate_extra_pages_${interval === 'month' ? 'monthly' : 'yearly'}`
export const pagePackPrice = (interval: BillingInterval) => interval === 'month' ? PAGE_PACK.monthly : PAGE_PACK.yearly
/** A site's page limit: its plan's, plus any packs it has bought (where the plan sells them) */
export const pageLimit = (limits: PlanLimits, packs: number) => limits.pagesPerSite + (limits.pagePacks ? packs * PAGE_PACK.pages : 0)
export const PAGE_PACK = { pages: 10, monthly: 500, yearly: 5000 }

/** Slate's own sites and platform admins: no bill, generous limits, no badge */
const COMPED: PlanLimits = { sites: 1000, pagesPerSite: 1000, formsPerSite: 100, peoplePerSite: 100, storageBytes: 100 * GB, blog: true, foodMenus: true, integrations: 'all', extraSiteMonthly: null, pagePacks: false, support: 'Priority' }

export const TRIAL_DAYS = 14

/** Bespoke websites (/bespoke): built by hand and looked after for the client, not on the CMS. Pence. */
export const BESPOKE = { buildWas: 100000, build: 75000, careMonthly: 6000, careHours: 1, hourly: 4500 }
/** What a free trial can do: everything in Business */
export const TRIAL_PLAN: PlanKey = 'business'

export const findPlan = (key: string | null | undefined) => PLANS.find(p => p.key === key) ?? null
export const priceLookupKey = (plan: PlanKey, interval: BillingInterval) => `slate_${plan}_${interval === 'month' ? 'monthly' : 'yearly'}`
export const formatPence = (p: number) => `£${(p / 100).toFixed(p % 100 ? 2 : 0)}`

/**
 * Where an account stands:
 *  comped   — no bill (Slate's own sites, platform admins, sites from before billing)
 *  trial    — inside the free trial
 *  active   — paying (includes past_due while Stripe retries the card)
 *  expired  — trial over or subscription ended: client sites are paused until a plan is chosen
 */
export type BillingStatus = 'comped' | 'trial' | 'active' | 'past_due' | 'expired'

export interface BillingSummary {
    status: BillingStatus
    plan: PlanKey | null
    interval: BillingInterval | null
    trialEndsAt: string | null
    currentPeriodEnd: string | null
    cancelAtPeriodEnd: boolean
    /** Limits in force now */
    limits: PlanLimits
    payerName: string | null
    youPay: boolean
    /** A price agreed with Slate for this customer, used instead of the list price */
    specialPrice: { plan: PlanKey, interval: BillingInterval, amount: number } | null
    /** On yearly Business/Studio and not had their free first-year domain yet */
    freeDomain: boolean
    /** The plan Slate has set up for whoever pays (Admin → Billing) */
    agreed: AgreedPlan | null
    /** A card plan is waiting for them to add their card */
    waitingForCard: boolean
}

export function limitsFor(status: BillingStatus, plan: PlanKey | null): PlanLimits {
    if (status === 'comped') return COMPED
    if (status === 'trial') return findPlan(TRIAL_PLAN)!.limits
    return findPlan(plan)?.limits ?? findPlan('starter')!.limits
}

export const formatGB = (bytes: number) => `${Math.round(bytes / GB)} GB`
export const integrationAllowed = (limits: PlanLimits, key: keyof SiteIntegrations) => limits.integrations === 'all' || limits.integrations.includes(key)
/** Webhooks, chat alerts and email lists come with the plans that include every integration. */
export const connectionsAllowed = (limits: PlanLimits) => limits.integrations === 'all'

/** The comparison rows shown on the home page and in Billing, all from the limits above. */
export function planRowsFor(): { label: string, values: string[] }[] {
    const n = (v: number, one: string, many: string) => v === 1 ? `1 ${one}` : `Up to ${v} ${many}`
    return [
        { label: 'Websites', values: PLANS.map(p => p.limits.extraSiteMonthly ? `${p.limits.sites}, then ${formatPence(p.limits.extraSiteMonthly)}/mo each` : '1') },
        { label: 'Pages per site', values: PLANS.map(p => p.limits.pagePacks ? `Up to ${p.limits.pagesPerSite}, then ${formatPence(PAGE_PACK.monthly)}/mo per ${PAGE_PACK.pages} more` : `Up to ${p.limits.pagesPerSite}`) },
        { label: 'Forms and replies inbox', values: PLANS.map(p => n(p.limits.formsPerSite, 'form', 'forms')) },
        { label: 'People who can edit', values: PLANS.map(p => p.limits.peoplePerSite === 1 ? 'Just you' : `Up to ${p.limits.peoplePerSite} per site`) },
        { label: 'Images and files', values: PLANS.map(p => `${formatGB(p.limits.storageBytes)}${p.limits.sites > 1 ? ' shared' : ''}`) },
        { label: 'Your own domain', values: PLANS.map(p => p.limits.sites > 1 ? 'Yes, on every site' : 'Yes') },
        { label: 'Blog', values: PLANS.map(p => p.limits.blog ? 'Yes' : '–') },
        { label: 'Food and drink menus', values: PLANS.map(p => p.limits.foodMenus ? 'Yes' : '–') },
        { label: 'Online booking (Calendly, Timely, Fresha or Treatwell)', values: PLANS.map(p => integrationAllowed(p.limits, 'calendly') ? 'Yes' : '–') },
        { label: 'Integrations', values: PLANS.map(p => p.limits.integrations === 'all' ? 'All' : 'Analytics, search and WhatsApp') },
        { label: 'Support', values: PLANS.map(p => p.limits.support) }
    ]
}

/** Short feature list for one plan (Billing page cards). */
export function planFeatures(p: PlanInfo): string[] {
    const l = p.limits
    return [
        l.extraSiteMonthly ? `${l.sites} websites, extra ones ${formatPence(l.extraSiteMonthly)}/mo` : '1 website',
        l.pagePacks ? `${l.pagesPerSite} pages, ${PAGE_PACK.pages} more for ${formatPence(PAGE_PACK.monthly)}/mo` : `Up to ${l.pagesPerSite} pages per site`,
        l.formsPerSite === 1 ? '1 contact form' : `Up to ${l.formsPerSite} forms`,
        l.peoplePerSite === 1 ? 'Just you editing' : `Up to ${l.peoplePerSite} editors per site`,
        `${formatGB(l.storageBytes)} for images and files`,
        ...(l.blog ? ['A blog'] : []),
        ...(integrationAllowed(l, 'calendly') ? ['Online booking'] : []),
        ...(l.foodMenus ? ['Food and drink menus'] : []),
        l.integrations === 'all' ? 'All integrations' : 'Analytics, search and WhatsApp',
        `${l.support} support`
    ]
}
