import { describe, expect, it } from 'vitest'
import { APPLICATION_PAGES } from '../../shared/utils/application'
import { BUSINESS_TYPES, businessLayout, businessLabel } from '../../shared/utils/businessTypes'
import { applicationPages } from '../../shared/utils/applicationPages'
import { cleanBlocks, findBlockType } from '../../shared/utils/blockTypes'
import { cleanFormInput } from '../../shared/utils/forms'
import { STARTER_LAYOUTS } from '../../shared/utils/starterLayouts'
import { SITE_TEMPLATES, findTemplate } from '../../shared/utils/siteTemplates'
import { STARTER_PHOTOS } from '../../shared/utils/starterPhotos'
import { templatePages } from '../../shared/utils/templatePages'

const answers = {
    name: 'Dave Price', email: 'dave@daveplumbing.co.uk', phone: '07700 900123', business: 'Dave Price Plumbing', sector: 'plumber', sectorOther: '',
    town: 'Chester', website: '', about: 'Boilers, bathrooms and repairs across Chester.', pages: ['About', 'Services', 'Contact'],
    domain: 'want', domainName: '', plan: 'unsure', extra: '', palette: 'unsure', theme: {}, colours: '', logo: ''
}
const FORM = '6f1c2a3e-1111-4c2d-9e0f-123456789abc'
const photo = (name: string) => ({ url: `/media/site/${name}.jpg`, alt: `A ${name} photo` })
const photosFor = (key: string) => Object.fromEntries(STARTER_PHOTOS.filter(p => p.template === key).map(p => [p.name, photo(p.name)]))

describe('kinds of business', () => {
    it('is a broad list in groups, each with a real starting template', () => {
        const all = BUSINESS_TYPES.flatMap(g => g.items)
        expect(all.length).toBeGreaterThanOrEqual(35)
        expect(new Set(all.map(i => i.key)).size).toBe(all.length)
        const keys = new Set(SITE_TEMPLATES.map(t => t.key))
        for (const i of all) expect(keys.has(i.layout as never), i.key).toBe(true)
        expect(businessLayout('plumber')).toBe('trade')
        expect(businessLayout('hair-salon')).toBe('beauty')
        expect(businessLayout('physio-or-chiropractor')).toBe('health')
        expect(businessLayout('cafe')).toBe('food')
        expect(businessLayout('florist')).toBe('shop')
        expect(businessLayout('accountant-or-bookkeeper')).toBe('professional')
        expect(businessLayout('photographer')).toBe('studio')
        expect(businessLayout('charity')).toBe('club')
        expect(businessLayout('dog-groomer-or-walker')).toBe('pet')
        expect(businessLayout('pet-sitter-or-boarding')).toBe('pet')
        // Older applications used the five broad groups
        expect(businessLayout('trades')).toBe('trade')
        expect(businessLayout('nope')).toBe('blank')
        // "Café" was once saved as "caf"
        expect(businessLayout('caf')).toBe('food')
        expect(businessLabel('caf')).toBe('Café')
        expect(businessLabel('plumber')).toBe('Plumber')
        expect(businessLabel('other', 'Ice cream van')).toBe('Ice cream van')
    })

    it('offers every template, plus Blank, as a starting layout, and still knows the old layout names', () => {
        expect(STARTER_LAYOUTS.map(l => l.id)).toEqual([...SITE_TEMPLATES.map(t => t.key), 'blank'])
        expect(findTemplate('practice').key).toBe('health')
        expect(findTemplate('nope').key).toBe('trade')
    })
})

describe('templates', () => {
    for (const t of SITE_TEMPLATES) {
        it(`${t.name}: every page builds from real blocks and settings`, () => {
            const pages = templatePages({ template: t, name: 'Test Business', label: 'Test', about: '', email: 'a@b.co', phone: '01632 960000', town: 'Chester', formId: FORM, photos: photosFor(t.key) }, APPLICATION_PAGES)
            expect(pages[0]!.path).toBe('/')
            expect(new Set(pages.map(p => p.path)).size).toBe(pages.length)
            for (const p of pages) {
                expect(p.blocks.length, p.title).toBeGreaterThanOrEqual(2)
                for (const b of p.blocks) expect(findBlockType(b.type), b.type).toBeTruthy()
                // Nothing the editor would throw away or change on save
                expect(cleanBlocks(JSON.parse(JSON.stringify(p.blocks))), p.title).toEqual(cleanBlocks(cleanBlocks(JSON.parse(JSON.stringify(p.blocks)))))
                for (const b of p.blocks) {
                    const cleaned = cleanBlocks([b])[0]!
                    for (const [k, v] of Object.entries(b.props)) if (typeof v === 'string') expect(cleaned.props[k], `${p.title} › ${b.type}.${k}`).toBe(v)
                }
            }
            const contact = pages.find(p => p.path === '/contact')!
            expect(contact.blocks.find(b => b.type === 'form')!.props.formId).toBe(FORM)
        })

        it(`${t.name}: has words for its pages and photos for every slot`, () => {
            expect(t.services.length).toBeGreaterThanOrEqual(6)
            expect(t.steps.length).toBe(3)
            expect(t.faqs.length).toBeGreaterThanOrEqual(4)
            expect(t.pages[0]).toBe('Home')
            for (const p of t.pages) expect(APPLICATION_PAGES, p).toContain(p)
            const names = STARTER_PHOTOS.filter(p => p.template === t.key).map(p => p.name).sort()
            expect(names).toEqual(['about', 'hero', 'work-1', 'work-2', 'work-3', 'work-4'])
        })
    }

    it('uses the photos on the page: a photo hero, the about picture and the gallery', () => {
        const t = findTemplate('trade')
        const pages = templatePages({ template: t, name: 'Dave Price Plumbing', label: 'Plumber in Chester', about: '', email: '', phone: '', town: '', formId: 'f', photos: photosFor('trade') }, ['Home', 'Our work', 'Contact'])
        const home = pages[0]!.blocks
        expect(home[0]!.props).toMatchObject({ layout: 'photo', imageUrl: '/media/site/hero.jpg', imageAlt: 'A hero photo' })
        expect(JSON.stringify(pages.find(p => p.path === '/our-work')!.blocks)).toContain('/media/site/work-1.jpg')
    })

    it('gives a trade a home page built to win quotes', () => {
        const pages = templatePages({ template: findTemplate('trade'), name: 'Dave Price Plumbing', label: '', about: '', email: '', phone: '', town: '', formId: 'f', photos: photosFor('trade') }, ['Home', 'Our work', 'Contact'])
        expect(pages[0]!.blocks.map(b => b.type)).toEqual(['hero', 'logos', 'services', 'imageText', 'beforeAfter', 'gallery', 'steps', 'reviews', 'faq', 'cta'])
        // Trust points to check with them, as tags under the hero
        expect(pages[0]!.blocks[1]!.props).toMatchObject({ style: 'tinted' })
        // Their own before and after photos go in: none are made up
        expect(pages[0]!.blocks[4]!.props).toMatchObject({ before: '', after: '' })
        expect(pages.find(p => p.title === 'Our work')!.blocks.map(b => b.type)).toEqual(['hero', 'beforeAfter', 'gallery', 'cta'])
        // The quote form asks where the job is
        expect(findTemplate('trade').formExtras.map(f => f.label)).toEqual(['Postcode of the job', 'Photos of the job'])
    })

    it('gives pet care a home page built to win an owner’s trust', () => {
        const pages = templatePages({ template: findTemplate('pet'), name: 'Wag and Walk', label: 'Dog walker in Lowton', about: '', email: '', phone: '', town: '', formId: 'f', photos: photosFor('pet') }, ['Home', 'Services', 'Prices', 'Contact'])
        expect(pages[0]!.blocks.map(b => b.type)).toEqual(['hero', 'logos', 'services', 'imageText', 'gallery', 'steps', 'reviews', 'faq', 'cta'])
        // Insurance, DBS and licence as tags under the hero, to check with them
        expect(JSON.stringify(pages[0]!.blocks[1]!.props)).toContain('DBS checked')
        expect(pages.map(p => p.title)).toEqual(['Home', 'Services', 'Prices', 'Enquire'])
        // The enquiry asks what they need, about the pet, and for dates from a calendar (an end date for stays)
        const dates = findTemplate('pet').formExtras.find(f => f.kind === 'date')
        expect(dates).toMatchObject({ label: 'Dates needed', range: true })
        expect(findTemplate('pet').formExtras.find(f => f.kind === 'select')?.options).toContain('Home boarding')
        expect(cleanFormInput({ fields: findTemplate('pet').formExtras }).fields.map(f => f.kind)).toEqual(['select', 'text', 'date'])
    })

    it('leaves the other layouts’ home pages as they were', () => {
        const home = (key: string) => templatePages({ template: findTemplate(key), name: 'X', label: '', about: '', email: '', phone: '', town: '', formId: 'f', photos: photosFor(key) }, ['Home', 'Contact'])[0]!.blocks.map(b => b.type)
        expect(home('beauty')).not.toContain('beforeAfter')
        expect(home('food')).not.toContain('logos')
    })

    it('falls back to a plain hero when there are no photos', () => {
        const pages = templatePages({ template: findTemplate('trade'), name: 'X', label: '', about: '', email: '', phone: '', town: '', formId: 'f', photos: {} }, ['Home'])
        expect(pages[0]!.blocks[0]!.props.layout).toBe('centred')
        expect(JSON.stringify(pages)).not.toContain('"imageUrl":"undefined')
    })

    it('names pages for the kind of business', () => {
        const titles = (key: string) => templatePages({ template: findTemplate(key), name: 'X', label: '', about: '', email: '', phone: '', town: '', formId: 'f', photos: {} }, ['Home', 'Services', 'Shop or menu', 'Bookings', 'Contact']).map(p => p.title)
        expect(titles('food')).toEqual(['Home', 'What we do', 'Menu', 'Book a table', 'Contact'])
        expect(titles('beauty')).toEqual(['Home', 'Treatments', 'Shop', 'Book', 'Contact'])
    })

    it('shows a food business its menu and opening hours', () => {
        const pages = templatePages({ template: findTemplate('food'), name: 'The Corner Café', label: '', about: '', email: '', phone: '', town: '', formId: 'f', photos: {} }, ['Home', 'Shop or menu', 'Contact'])
        expect(pages[0]!.blocks.map(b => b.type)).toEqual(expect.arrayContaining(['foodMenu', 'hoursMap']))
        expect(pages.find(p => p.path === '/contact')!.blocks.map(b => b.type)).toContain('hoursMap')
    })

    it('gives every template a sample price list and a form with the right extra questions', () => {
        for (const t of SITE_TEMPLATES) expect(t.prices.length, t.key).toBeGreaterThanOrEqual(3)
        expect(findTemplate('trade').formExtras.map(f => f.kind)).toContain('files')
        expect(findTemplate('food').formExtras.map(f => f.label)).toEqual(expect.arrayContaining(['Date and time', 'Number of people']))
        expect(findTemplate('food').sampleMenu?.length).toBeGreaterThanOrEqual(2)
    })
})

describe('starting photos', () => {
    it('lists each Pexels photo once, with where it came from and a description', () => {
        expect(new Set(STARTER_PHOTOS.map(p => `${p.template}/${p.name}`)).size).toBe(STARTER_PHOTOS.length)
        expect(new Set(STARTER_PHOTOS.map(p => p.pexelsId)).size).toBe(STARTER_PHOTOS.length)
        for (const p of STARTER_PHOTOS) {
            expect(p.pexelsId, p.name).toMatch(/^\d+$/)
            expect(p.photographer.trim(), p.name).not.toBe('')
            expect(p.alt.length, `${p.template}/${p.name}`).toBeGreaterThan(10)
        }
    })
})

describe('the pages they ask for', () => {
    const pages = applicationPages(answers, 'form-1')

    it('makes Home first, then their pages, with Contact last (named for a trade)', () => {
        expect(pages.map(p => p.title)).toEqual(['Home', 'About', 'Services', 'Get a quote'])
        expect(pages.map(p => p.path)).toEqual(['/', '/about', '/services', '/contact'])
    })

    it('gives Home a hero then content, about their business', () => {
        const home = pages[0]!.blocks
        expect(home[0]!.type).toBe('hero')
        expect(home[0]!.props.heading).toBe('Dave Price Plumbing')
        expect(home[0]!.props.eyebrow).toBe('Plumber in Chester')
        expect(home.length).toBeGreaterThanOrEqual(4)
        expect(JSON.stringify(home)).toContain('Boilers, bathrooms and repairs')
    })

    it('gives Contact their details and the form', () => {
        const contact = pages.find(p => p.path === '/contact')!.blocks
        expect(contact.map(b => b.type)).toEqual(expect.arrayContaining(['contact', 'form']))
        const details = contact.find(b => b.type === 'contact')!
        expect(details.props.email).toBe('dave@daveplumbing.co.uk')
        expect(details.props.phone).toBe('07700 900123')
        expect(contact.find(b => b.type === 'form')!.props.formId).toBe('form-1')
    })

    it('fills their chosen pages with blocks for a trade, not a blank page', () => {
        const services = pages.find(p => p.title === 'Services')!.blocks
        expect(services.map(b => b.type)).toEqual(expect.arrayContaining(['hero', 'services', 'cta']))
    })

    it('puts the form on Home when there’s no Contact page', () => {
        const noContact = applicationPages({ ...answers, pages: ['About'] }, 'form-1')
        expect(noContact.map(p => p.title)).toEqual(['Home', 'About'])
        expect(noContact[0]!.blocks.some(b => b.type === 'form')).toBe(true)
    })
})
