import { describe, expect, it } from 'vitest'
import { APPLICATION_PAGES, checkApplicationStep, cleanApplication } from '../../shared/utils/application'

const good = {
    name: 'Dave Price', email: 'dave@daveplumbing.co.uk', phone: '07700 900123',
    business: 'Dave Price Plumbing', sector: 'trades', town: 'Chester', website: '', about: 'Boilers, bathrooms and repairs across Chester.',
    pages: ['Home', 'Services', 'Contact'], domain: 'want', domainName: 'daveplumbing.co.uk', plan: 'business', extra: '',
    palette: 'Workshop green', colours: 'Navy and orange like my van', logo: 'yes',
    theme: { primary: '#2F5D50', headingFont: 'Fraunces', bodyFont: 'Inter', corners: 'soft' }
}

describe('applications', () => {
    it('accepts a complete application and trims it', () => {
        const r = cleanApplication({ ...good, name: '  Dave Price ', email: 'DAVE@daveplumbing.co.uk', junk: 'x' })
        expect('error' in r).toBe(false)
        if ('value' in r) {
            expect(r.value.name).toBe('Dave Price')
            expect(r.value.email).toBe('dave@daveplumbing.co.uk')
            expect(r.value).not.toHaveProperty('junk')
        }
    })

    it('says which step needs fixing', () => {
        expect(checkApplicationStep(1, { ...good, email: 'nope' })).toMatch(/email/i)
        expect(checkApplicationStep(1, { ...good, name: '' })).toMatch(/name/i)
        expect(checkApplicationStep(2, { ...good, business: '' })).toMatch(/business/i)
        expect(checkApplicationStep(2, { ...good, about: '' })).toMatch(/what you do/i)
        expect(checkApplicationStep(3, { ...good, pages: [] })).toMatch(/page/i)
        expect(checkApplicationStep(3, { ...good, domain: 'maybe' })).toMatch(/domain/i)
        expect(checkApplicationStep(4, { ...good, palette: 'Neon' })).toMatch(/look/i)
        expect(checkApplicationStep(4, { ...good, palette: 'unsure' })).toBeNull()
        expect(checkApplicationStep(4, { ...good, logo: 'maybe' })).toMatch(/logo/i)
        expect(checkApplicationStep(1, good)).toBeNull()
        const bad = cleanApplication({ ...good, business: '' })
        expect('error' in bad && bad.step).toBe(2)
    })

    it('keeps only safe look choices', () => {
        const r = cleanApplication({ ...good, palette: 'custom', theme: { primary: '#abcdef', accent: 'red', headingFont: 'Comic Sans', bodyFont: 'Lora', corners: 'blob', logo: 'https://evil' } })
        if (!('value' in r)) throw new Error('should pass')
        expect(r.value.theme).toEqual({ primary: '#ABCDEF', bodyFont: 'Lora' })
    })

    it('only keeps pages from the list, and limits lengths', () => {
        const r = cleanApplication({ ...good, pages: ['Home', '<script>', 'Contact'], about: 'x'.repeat(5000) })
        if (!('value' in r)) throw new Error('should pass')
        expect(r.value.pages).toEqual(['Home', 'Contact'])
        expect(r.value.about.length).toBeLessThanOrEqual(2000)
        expect(APPLICATION_PAGES).toContain('Home')
    })
})

describe('starting looks', () => {
    it('each has its own accent colour', async () => {
        const { THEME_PRESETS, DEFAULT_THEME } = await import('../../shared/utils/siteTheme')
        const accents = THEME_PRESETS.map(p => p.theme.accent ?? DEFAULT_THEME.accent)
        expect(new Set(accents).size).toBe(THEME_PRESETS.length)
    })
})
