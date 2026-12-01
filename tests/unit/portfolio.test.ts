import { describe, expect, it } from 'vitest'
import { cleanMediaCategories, cleanMediaCategory, mediaCategoriesOf, portfolioImages } from '../../shared/utils/portfolio'

const img = (id: string, favourite: boolean, categories: string[]) => ({ id, url: `/m/${id}.jpg`, alt: '', width: 100, height: 100, favourite, categories })
const library = [
    img('a', true, ['Weddings']),
    img('b', false, ['Weddings', 'Portraits']),
    img('c', true, ['Portraits']),
    img('d', false, []),
    img('e', true, [])
]

describe('media categories', () => {
    it('tidies a category name', () => {
        expect(cleanMediaCategory('  Weddings   and   parties ')).toBe('Weddings and parties')
        expect(cleanMediaCategory('x'.repeat(80))).toHaveLength(40)
        expect(cleanMediaCategory(42)).toBe('')
    })
    it('drops empty and repeated categories (ignoring case) and keeps at most 20', () => {
        expect(cleanMediaCategories(['Weddings', 'weddings', ' ', 'Portraits'])).toEqual(['Weddings', 'Portraits'])
        expect(cleanMediaCategories(Array.from({ length: 30 }, (_, i) => `C${i}`))).toHaveLength(20)
        expect(cleanMediaCategories('Weddings')).toEqual([])
    })
    it('lists a library’s categories alphabetically, once each', () => {
        expect(mediaCategoriesOf(library)).toEqual(['Portraits', 'Weddings'])
    })
})

describe('which pictures a Portfolio block shows', () => {
    it('shows favourites', () => {
        expect(portfolioImages(library, { source: 'favourites' }).map(i => i.id)).toEqual(['a', 'c', 'e'])
    })
    it('shows one category, matching case loosely', () => {
        expect(portfolioImages(library, { source: 'category', category: 'weddings' }).map(i => i.id)).toEqual(['a', 'b'])
    })
    it('can show only the favourites in a category', () => {
        expect(portfolioImages(library, { source: 'category', category: 'Weddings', onlyFavourites: true }).map(i => i.id)).toEqual(['a'])
    })
    it('shows nothing for a category that no longer exists', () => {
        expect(portfolioImages(library, { source: 'category', category: 'Gone' })).toEqual([])
        expect(portfolioImages(library, { source: 'category', category: '' })).toEqual([])
    })
    it('shows everything that has a category, for the filter view', () => {
        expect(portfolioImages(library, { source: 'all' }).map(i => i.id)).toEqual(['a', 'b', 'c'])
    })
    it('stops at the number asked for', () => {
        expect(portfolioImages(library, { source: 'favourites', count: 2 }).map(i => i.id)).toEqual(['a', 'c'])
        expect(portfolioImages(library, { source: 'favourites', count: 0 })).toHaveLength(3)
    })
})
