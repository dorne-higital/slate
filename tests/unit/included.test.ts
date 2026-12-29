import { describe, expect, it } from 'vitest'
import { cleanIncluded, DEFAULT_INCLUDED, includedFromTier, includedRows, integrationAllowed, storageBytes } from '../../shared/utils/included'

describe('what a client’s agreement includes', () => {
    it('cleans what the admin sends, clamping numbers and keeping the rest from the fallback', () => {
        const i = cleanIncluded({ pagesPerSite: '30', blog: false, storageGB: 9999 })
        expect(i).toEqual({ ...DEFAULT_INCLUDED, pagesPerSite: 30, blog: false, storageGB: 500 })
        expect(cleanIncluded(null)).toEqual(DEFAULT_INCLUDED)
        expect(cleanIncluded({ formsPerSite: 0, integrations: 'nope' }).formsPerSite).toBe(1)
        expect(cleanIncluded({ integrations: 'basic' }).integrations).toBe('basic')
    })
    it('starts from what Business gave, so trials work as before', () => {
        expect(DEFAULT_INCLUDED).toEqual({ sites: 1, pagesPerSite: 20, formsPerSite: 20, peoplePerSite: 5, storageGB: 25, blog: true, foodMenus: true, integrations: 'all', customerAccounts: false })
    })
    it('copies each old plan across with its bought page packs and extra sites', () => {
        expect(includedFromTier('business', 2, 0).pagesPerSite).toBe(40)
        expect(includedFromTier('studio', 0, 3).sites).toBe(8)
        expect(includedFromTier('studio', 0, 0)).toMatchObject({ sites: 5, pagesPerSite: 100, peoplePerSite: 10, storageGB: 50 })
        expect(includedFromTier('starter', 5, 0)).toEqual({ sites: 1, pagesPerSite: 5, formsPerSite: 1, peoplePerSite: 1, storageGB: 5, blog: false, foodMenus: false, integrations: 'basic', customerAccounts: false })
        expect(includedFromTier(null, 0, 0)).toEqual(DEFAULT_INCLUDED)
    })
    it('limits basic integrations to analytics, search and WhatsApp', () => {
        const basic = { ...DEFAULT_INCLUDED, integrations: 'basic' as const }
        expect(integrationAllowed(basic, 'calendly')).toBe(false)
        expect(integrationAllowed(basic, 'ga4')).toBe(true)
        expect(integrationAllowed(DEFAULT_INCLUDED, 'calendly')).toBe(true)
        expect(storageBytes(DEFAULT_INCLUDED)).toBe(25 * 1024 ** 3)
    })
    it('lists what’s included in plain words, with use beside the allowances', () => {
        const rows = includedRows({ ...DEFAULT_INCLUDED, pagesPerSite: 30, foodMenus: false }, { pages: 14 })
        expect(rows[0]).toBe('30 pages (14 used)')
        expect(rows).toContain('Blog')
        expect(rows).toContain('All integrations')
        expect(rows).not.toContain('Food and drink menus')
        expect(includedRows({ ...DEFAULT_INCLUDED, formsPerSite: 1, peoplePerSite: 1 })).toEqual(expect.arrayContaining(['1 form', 'Just you can edit']))
    })
})
