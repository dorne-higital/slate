import { describe, expect, it } from 'vitest'
import { BUSINESS_TYPES, businessLayout, businessLabel } from '../../shared/utils/businessTypes'
import { applicationPages } from '../../shared/utils/applicationPages'
import { findBlockType } from '../../shared/utils/blockTypes'
import { STARTER_LAYOUTS } from '../../shared/utils/starterLayouts'

const answers = {
    name: 'Dave Price', email: 'dave@daveplumbing.co.uk', phone: '07700 900123', business: 'Dave Price Plumbing', sector: 'plumber', sectorOther: '',
    town: 'Chester', website: '', about: 'Boilers, bathrooms and repairs across Chester.', pages: ['About', 'Services', 'Contact'],
    domain: 'want', domainName: '', plan: 'unsure', extra: '', palette: 'unsure', theme: {}, colours: '', logo: ''
}

describe('kinds of business', () => {
    it('is a broad list in groups, each with a real starting layout', () => {
        const all = BUSINESS_TYPES.flatMap(g => g.items)
        expect(all.length).toBeGreaterThanOrEqual(35)
        expect(new Set(all.map(i => i.key)).size).toBe(all.length)
        const layouts = new Set(STARTER_LAYOUTS.map(l => l.id))
        for (const i of all) expect(layouts.has(i.layout), i.key).toBe(true)
        expect(businessLayout('plumber')).toBe('trade')
        expect(businessLayout('hair-salon')).toBe('practice')
        // Older applications used the five broad groups
        expect(businessLayout('trades')).toBe('trade')
        expect(businessLayout('nope')).toBe('blank')
        expect(businessLabel('plumber')).toBe('Plumber')
        expect(businessLabel('other', 'Ice cream van')).toBe('Ice cream van')
    })
})

describe('the pages they ask for', () => {
    const pages = applicationPages(answers, 'form-1')

    it('makes Home first, then their pages, with Contact last', () => {
        expect(pages.map(p => p.title)).toEqual(['Home', 'About', 'Services', 'Contact'])
        expect(pages[0]!.path).toBe('/')
        expect(pages.map(p => p.path)).toEqual(['/', '/about', '/services', '/contact'])
    })

    it('gives Home a hero then content, about their business', () => {
        const home = pages[0]!.blocks
        expect(home[0]!.type).toBe('hero')
        expect(home[0]!.props.heading).toBe('Dave Price Plumbing')
        expect(home.length).toBeGreaterThanOrEqual(3)
        expect(JSON.stringify(home)).toContain('Boilers, bathrooms and repairs')
    })

    it('gives Contact their details and the form', () => {
        const contact = pages.find(p => p.title === 'Contact')!.blocks
        expect(contact.map(b => b.type)).toEqual(expect.arrayContaining(['contact', 'form']))
        const details = contact.find(b => b.type === 'contact')!
        expect(details.props.email).toBe('dave@daveplumbing.co.uk')
        expect(details.props.phone).toBe('07700 900123')
        expect(contact.find(b => b.type === 'form')!.props.formId).toBe('form-1')
    })

    it('gives other pages a general content layout', () => {
        const about = pages.find(p => p.title === 'About')!.blocks
        expect(about.map(b => b.type)).toEqual(['hero', 'text', 'cta'])
    })

    it('only uses blocks that exist, and puts the form on Home when there’s no Contact page', () => {
        for (const p of pages) for (const b of p.blocks) expect(findBlockType(b.type), b.type).toBeTruthy()
        const noContact = applicationPages({ ...answers, pages: ['About'] }, 'form-1')
        expect(noContact.map(p => p.title)).toEqual(['Home', 'About'])
        expect(noContact[0]!.blocks.some(b => b.type === 'form')).toBe(true)
    })
})
