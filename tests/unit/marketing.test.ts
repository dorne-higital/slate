import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { MARKETING_PAGES, marketingPage } from '../../shared/utils/marketing'

// slatecms.co.uk is the enquiry landing page, guides, help, privacy and terms. Nothing else.
const SPEC_PATHS = ['/', '/guides', '/help', '/privacy', '/terms']

describe('marketing page registry', () => {
    it('paths are unique and start with /', () => {
        const paths = MARKETING_PAGES.map(p => p.path)
        expect(new Set(paths).size).toBe(paths.length)
        paths.forEach(p => expect(p.startsWith('/')).toBe(true))
    })

    it('titles are at most 60 characters and descriptions 120 to 160', () => {
        for (const p of MARKETING_PAGES) {
            expect(p.title.length, p.path).toBeLessThanOrEqual(60)
            expect(p.description.length, p.path).toBeGreaterThanOrEqual(120)
            expect(p.description.length, p.path).toBeLessThanOrEqual(160)
        }
    })

    it('every spec path is present', () => {
        expect(MARKETING_PAGES.map(p => p.path).sort()).toEqual([...SPEC_PATHS].sort())
        expect(marketingPage('/terms').path).toBe('/terms')
        expect(() => marketingPage('/pricing')).toThrow()
    })

    it('every page names a share image under /og/', () => {
        MARKETING_PAGES.forEach(p => expect(p.image).toMatch(/^\/og\/[a-z0-9-]+\.png$/))
    })
})


describe('no tiers or prices', () => {
    // Prices are agreed with each client, so nothing public or in the CMS names a tier or a monthly price
    const files = [
        'app/pages/index.vue', 'app/pages/terms.vue', 'app/pages/privacy.vue', 'app/pages/guides/index.vue', 'app/pages/guides/[slug].vue',
        'app/pages/help/index.vue', 'app/pages/help/[slug].vue', 'app/components/LegalPage.vue', 'app/components/ClosedForMaintenance.vue',
        'app/pages/sites/[siteId]/billing.vue', 'app/pages/sites/[siteId]/integrations.vue', 'app/pages/sites/[siteId]/food.vue', 'app/pages/sites/index.vue',
        ...readdirSync('content/help').map(f => `content/help/${f}`)
    ]
    it.each(files)('%s', (file) => {
        const text = readFileSync(file, 'utf8')
        expect(text).not.toMatch(/\b(Starter|Business|Studio) plans?\b|Business and Studio|on Business\b/)
        expect(text).not.toMatch(/£\d+(\.\d\d)? (a|per) month/)
    })
})

describe('share images', () => {
    it('every page’s share image exists at 1200×630', async () => {
        const { readFileSync, existsSync } = await import('node:fs')
        const images = [...new Set(MARKETING_PAGES.map(p => p.image))]
        for (const img of images) {
            const file = `public${img}`
            expect(existsSync(file), file).toBe(true)
            const png = readFileSync(file)
            // PNG header: width and height are the big-endian numbers at bytes 16 and 20
            expect([png.readUInt32BE(16), png.readUInt32BE(20)], file).toEqual([1200, 630])
        }
    })
})
