import { describe, expect, it } from 'vitest'
import { blockShown, cleanHiddenSections, defaultHiddenSections, hiddenForLayout, OPTIONAL_SECTIONS } from '../../shared/utils/siteSections'

describe('optional sections of the CMS menu', () => {
    it('are blog, projects, events, forms and food and drink', () => {
        expect(OPTIONAL_SECTIONS.map(s => s.key)).toEqual(['blog', 'projects', 'events', 'forms', 'food'])
    })
    it('keeps only known sections, once each', () => {
        expect(cleanHiddenSections(['food', 'food', 'pages', 'media', 'blog', 3])).toEqual(['food', 'blog'])
        expect(cleanHiddenSections('food')).toEqual([])
    })
})

describe('starting sections for a kind of business', () => {
    it('gives cafés, restaurants and pubs food and drink, not projects; pubs get events too', () => {
        for (const k of ['cafe', 'restaurant-or-takeaway', 'bakery', 'butcher-or-deli']) expect(defaultHiddenSections(k), k).toEqual(['projects', 'events'])
        expect(defaultHiddenSections('pub-or-bar')).toEqual(['projects'])
    })
    it('gives trades and creatives projects, not food and drink', () => {
        for (const k of ['builder', 'plumber', 'photographer']) expect(defaultHiddenSections(k), k).toEqual(['events', 'food'])
        expect(defaultHiddenSections('wedding-or-events')).toEqual(['food'])
    })
    it('gives clubs, classes and community groups events', () => {
        for (const k of ['sports-club', 'charity', 'church', 'school-or-nursery', 'yoga-or-pilates', 'personal-trainer']) expect(defaultHiddenSections(k), k).toEqual(['projects', 'food'])
    })
    it('hides all three for everyone else, and for unknown or old kinds', () => {
        for (const k of ['hair-salon', 'accountant-or-bookkeeper', 'other', '', 'nonsense']) expect(defaultHiddenSections(k), k).toEqual(['projects', 'events', 'food'])
    })
    it('never hides the blog or forms to start with', () => {
        for (const k of ['cafe', 'builder', 'hair-salon']) expect(defaultHiddenSections(k)).not.toEqual(expect.arrayContaining(['blog']))
        for (const k of ['cafe', 'builder', 'hair-salon']) expect(defaultHiddenSections(k)).not.toEqual(expect.arrayContaining(['forms']))
    })
})

describe('blocks for hidden sections', () => {
    it('drop out of the block library', () => {
        expect(blockShown('foodMenu', ['food'])).toBe(false)
        expect(blockShown('projects', ['projects'])).toBe(false)
        expect(blockShown('latestPosts', ['blog'])).toBe(false)
        expect(blockShown('form', ['forms'])).toBe(false)
        expect(blockShown('eventCalendar', ['events'])).toBe(false)
    })
    it('stay when their section is shown, and other blocks always stay', () => {
        expect(blockShown('foodMenu', ['projects'])).toBe(true)
        expect(blockShown('hero', ['blog', 'projects', 'forms', 'food'])).toBe(true)
        expect(blockShown('portfolio', ['projects'])).toBe(true)
    })
})

describe('starting sections for sites made without an application', () => {
    it('only show food and drink on the shop and café layout', () => {
        expect(hiddenForLayout('shop')).toEqual([])
        expect(hiddenForLayout('trade')).toEqual(['food'])
        expect(hiddenForLayout(undefined)).toEqual(['food'])
    })
})
