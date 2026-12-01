// Food and drink menus (cafés, pubs, restaurants): the shape stored in food_menus.sections, and the rules that clean it.
// Prices are stored in pence. The Menu block shows them; the CMS edits them at /sites/{id}/food.
import { safeUrl } from './blockTypes'

export interface MenuPrice {
    /** e.g. "Small", "175ml", "Bottle". Empty for a single price */
    label: string
    /** Pence */
    price: number
}

export interface FoodItem {
    id: string
    name: string
    description: string
    prices: MenuPrice[]
    /** Keys from ALLERGENS */
    allergens: string[]
    /** Keys from DIETS */
    diet: string[]
    image: string
    soldOut: boolean
    /** Kept in the CMS but not shown on the site */
    hidden: boolean
}

export interface FoodSection {
    id: string
    name: string
    intro: string
    items: FoodItem[]
}

/** A menu as the site and the CMS see it */
export interface FoodMenu {
    id: string
    name: string
    intro: string
    footnote: string
    sections: FoodSection[]
}

const LIMITS = { sections: 30, items: 100, prices: 4 }

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const idOf = (v: unknown) => (typeof v === 'string' && /^[\w-]{1,64}$/.test(v) ? v : crypto.randomUUID())
const pick = (v: unknown, allowed: string[]) => [...new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && allowed.includes(x)) : [])]

/** What someone typed ("4.50", "£12", 7.25) as pence, or null if it isn't a price. Up to £9,999.99. */
export function parseMenuPrice(v: unknown): number | null {
    const s = typeof v === 'number' ? String(v) : typeof v === 'string' ? v.trim().replace(/^£/, '').replace(/,/g, '') : ''
    if (!/^\d{1,4}(\.\d{1,2})?$/.test(s)) return null
    return Math.round(Number(s) * 100)
}

/** Pence as "£4.50", or "£12" when there are no pence */
export const formatMenuPrice = (p: number) => `£${(p / 100).toFixed(p % 100 ? 2 : 0)}`

/** The menu's own words, cleaned for saving */
export function cleanFoodMenuInput(input: Record<string, unknown>) {
    return {
        name: str(input.name, 80) || 'Menu',
        intro: str(input.intro, 600),
        footnote: str(input.footnote, 600)
    }
}

function cleanItem(raw: Record<string, unknown>): FoodItem | null {
    const name = str(raw.name, 120)
    if (!name) return null
    const prices = (Array.isArray(raw.prices) ? raw.prices : []).slice(0, LIMITS.prices).flatMap((p: Record<string, unknown>) => {
        const price = parseMenuPrice(p?.price)
        return price === null ? [] : [{ label: str(p?.label, 30), price }]
    })
    return {
        id: idOf(raw.id),
        name,
        description: str(raw.description, 400),
        prices,
        allergens: pick(raw.allergens, ALLERGENS.map(a => a.key)),
        diet: pick(raw.diet, DIETS.map(d => d.key)),
        image: safeUrl(str(raw.image, 1000)),
        soldOut: raw.soldOut === true,
        hidden: raw.hidden === true
    }
}

/** Rebuilds a menu's sections from what the editor sent, dropping anything unknown. Used on every save. */
export function cleanFoodSections(input: unknown): FoodSection[] {
    if (!Array.isArray(input)) return []
    return input.slice(0, LIMITS.sections).flatMap((raw) => {
        if (!raw || typeof raw !== 'object') return []
        const s = raw as Record<string, unknown>
        const items = (Array.isArray(s.items) ? s.items : []).slice(0, LIMITS.items)
            .map(i => (i && typeof i === 'object' ? cleanItem(i as Record<string, unknown>) : null))
            .filter((i): i is FoodItem => !!i)
        return [{ id: idOf(s.id), name: str(s.name, 80), intro: str(s.intro, 300), items }]
    })
}

/** The 14 allergens UK food businesses must tell customers about */
export const ALLERGENS: { key: string, label: string }[] = [
    { key: 'celery', label: 'Celery' },
    { key: 'gluten', label: 'Cereals containing gluten' },
    { key: 'crustaceans', label: 'Crustaceans' },
    { key: 'eggs', label: 'Eggs' },
    { key: 'fish', label: 'Fish' },
    { key: 'lupin', label: 'Lupin' },
    { key: 'milk', label: 'Milk' },
    { key: 'molluscs', label: 'Molluscs' },
    { key: 'mustard', label: 'Mustard' },
    { key: 'nuts', label: 'Tree nuts' },
    { key: 'peanuts', label: 'Peanuts' },
    { key: 'sesame', label: 'Sesame' },
    { key: 'soya', label: 'Soya' },
    { key: 'sulphites', label: 'Sulphites' }
]

export const DIETS: { key: string, short: string, label: string }[] = [
    { key: 'v', short: 'V', label: 'Vegetarian' },
    { key: 'vg', short: 'VG', label: 'Vegan' },
    { key: 'gf', short: 'GF', label: 'Gluten free' },
    { key: 'df', short: 'DF', label: 'Dairy free' }
]
