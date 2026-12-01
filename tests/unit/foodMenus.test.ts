import { describe, expect, it } from 'vitest'
import { ALLERGENS, cleanFoodMenuInput, cleanFoodSections, DIETS, formatMenuPrice, parseMenuPrice } from '../../shared/utils/foodMenus'

describe('food menu prices', () => {
    it('reads what people type as pence', () => {
        expect(parseMenuPrice('4.50')).toBe(450)
        expect(parseMenuPrice('£12')).toBe(1200)
        expect(parseMenuPrice(' 3.5 ')).toBe(350)
        expect(parseMenuPrice(7.25)).toBe(725)
        expect(parseMenuPrice('1,250.00')).toBe(125000)
    })
    it('leaves a price empty when it isn’t a price', () => {
        expect(parseMenuPrice('')).toBeNull()
        expect(parseMenuPrice('market price')).toBeNull()
        expect(parseMenuPrice('-2')).toBeNull()
        expect(parseMenuPrice('4.555')).toBeNull()
        expect(parseMenuPrice('100000')).toBeNull()
    })
    it('shows pounds, with pence only when there are some', () => {
        expect(formatMenuPrice(450)).toBe('£4.50')
        expect(formatMenuPrice(1200)).toBe('£12')
        expect(formatMenuPrice(5)).toBe('£0.05')
    })
})

describe('allergens and diets', () => {
    it('lists the 14 UK allergens', () => {
        expect(ALLERGENS).toHaveLength(14)
        expect(ALLERGENS.map(a => a.key)).toEqual(expect.arrayContaining(['gluten', 'peanuts', 'nuts', 'milk', 'sulphites', 'lupin', 'molluscs']))
    })
    it('has short codes for vegetarian, vegan, gluten free and dairy free', () => {
        expect(DIETS.map(d => d.short)).toEqual(['V', 'VG', 'GF', 'DF'])
    })
})

describe('cleaning a menu', () => {
    it('keeps the menu’s words, trimmed and cut to length', () => {
        const m = cleanFoodMenuInput({ name: '  Lunch  ', intro: 'Served 12 till 3', footnote: 'x'.repeat(2000) })
        expect(m.name).toBe('Lunch')
        expect(m.intro).toBe('Served 12 till 3')
        expect(m.footnote).toHaveLength(600)
    })
    it('names a menu with no name', () => {
        expect(cleanFoodMenuInput({ name: '   ' }).name).toBe('Menu')
    })

    it('drops unknown allergens and diets, and repeated ones', () => {
        const [s] = cleanFoodSections([{ name: 'Mains', items: [{ name: 'Pie', allergens: ['gluten', 'gluten', 'plutonium'], diet: ['v', 'meat'] }] }])
        expect(s!.items[0]!.allergens).toEqual(['gluten'])
        expect(s!.items[0]!.diet).toEqual(['v'])
    })
    it('turns typed prices into pence and drops prices that aren’t prices', () => {
        const [s] = cleanFoodSections([{ name: 'Drinks', items: [{ name: 'House red', prices: [{ label: '175ml', price: '6.50' }, { label: 'Bottle', price: '24' }, { label: 'Magnum', price: 'ask' }] }] }])
        expect(s!.items[0]!.prices).toEqual([{ label: '175ml', price: 650 }, { label: 'Bottle', price: 2400 }])
    })
    it('drops items with no name, and keeps ids that look like ids', () => {
        const [s] = cleanFoodSections([{ id: 'sec-1', name: 'Starters', items: [{ id: 'abc_1', name: 'Soup' }, { id: '<script>', name: 'Bread' }, { name: '  ' }] }])
        expect(s!.id).toBe('sec-1')
        expect(s!.items.map(i => i.name)).toEqual(['Soup', 'Bread'])
        expect(s!.items[0]!.id).toBe('abc_1')
        expect(s!.items[1]!.id).toMatch(/^[\w-]{1,64}$/)
        expect(s!.items[1]!.id).not.toBe('<script>')
    })
    it('keeps sold out and hidden as true or false, and only safe picture addresses', () => {
        const [s] = cleanFoodSections([{ name: 'Cakes', items: [{ name: 'Brownie', soldOut: 'yes', hidden: 1, image: 'javascript:alert(1)' }, { name: 'Scone', image: '/media/abc.jpg' }] }])
        expect(s!.items[0]!.soldOut).toBe(false)
        expect(s!.items[0]!.hidden).toBe(false)
        expect(s!.items[0]!.image).toBe('')
        expect(s!.items[1]!.image).toBe('/media/abc.jpg')
    })
    it('caps how much a menu can hold', () => {
        const many = Array.from({ length: 40 }, (_, i) => ({ name: `S${i}`, items: Array.from({ length: 150 }, (_, j) => ({ name: `I${j}`, prices: Array.from({ length: 9 }, () => ({ label: '', price: '1' })) })) }))
        const out = cleanFoodSections(many)
        expect(out).toHaveLength(30)
        expect(out[0]!.items).toHaveLength(100)
        expect(out[0]!.items[0]!.prices).toHaveLength(4)
    })
    it('treats anything that isn’t a list as no sections', () => {
        expect(cleanFoodSections('nope')).toEqual([])
        expect(cleanFoodSections([null, 3, 'x'])).toEqual([])
    })
})
