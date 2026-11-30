import { APPLICATION_PAGES } from './application'
import { businessLabel } from './businessTypes'
import { slugify } from './slugify'

/**
 * The pages a new site starts with, from what the applicant asked for in "Get started":
 * Home (a hero, then content), their chosen pages (a general content layout) and Contact (details and the form).
 * Words come from their answers where we have them; the rest are short prompts for Dan or them to replace.
 */
export interface StarterPage { title: string, path: string, blocks: Block[] }

const block = (type: string, props: Record<string, unknown>): Block => ({ id: crypto.randomUUID(), type, props } as Block)

/** A one-line prompt for each page, saying what to write there. */
const PROMPTS: Record<string, string> = {
    'About': 'Tell visitors who you are, how you started and what makes you different.',
    'Services': 'List what you offer, with a sentence or two on each so people know what to expect.',
    'Prices': 'Set out your prices or packages, and what’s included in each.',
    'Our work': 'Show a few recent jobs, with photos and a line about each one.',
    'Reviews': 'Share what customers say about you. A name and town with each review builds trust.',
    'Team': 'Introduce the people behind the business, with a photo and a line about each.',
    'FAQs': 'Answer the questions customers ask most, so they don’t have to.',
    'Blog': 'News, tips and updates from the business.',
    'Bookings': 'Explain how booking works, and let people pick a time.',
    'Shop or menu': 'Show what you sell or serve, with prices.'
}

export function applicationPages(a: Application, contactFormId: string): StarterPage[] {
    const town = a.town ? `in ${a.town}` : ''
    const contactPath = a.pages.includes('Contact') ? '/contact' : '/#contact'
    const ctaBlock = () => block('cta', { eyebrow: 'Get in touch', heading: 'Ready to talk?', text: `Send us a message and we’ll get back to you soon.`, buttonLabel: 'Contact us', buttonUrl: contactPath, sectionBg: 'primary' })
    const form = () => block('form', { heading: 'Send us a message', intro: 'We’ll get back to you within a working day.', formId: contactFormId, sectionId: 'contact' })

    const home: StarterPage = {
        title: 'Home',
        path: '/',
        blocks: [
            block('hero', { layout: 'centred', eyebrow: [businessLabel(a.sector, a.sectorOther), town].filter(Boolean).join(' '), heading: a.business, text: a.about, buttonLabel: 'Get in touch', buttonUrl: contactPath }),
            block('text', { align: 'left', eyebrow: 'About us', heading: `Welcome to ${a.business}`, body: a.about || PROMPTS.About }),
            block('services', { eyebrow: 'What we do', heading: 'How we can help', intro: '', columns: '3', items: [
                { title: 'Your first service', text: 'A sentence about it.' },
                { title: 'Your second service', text: 'A sentence about it.' },
                { title: 'Your third service', text: 'A sentence about it.' }
            ] }),
            ...(a.pages.includes('Contact') ? [ctaBlock()] : [form()])
        ]
    }

    const middle = APPLICATION_PAGES.filter(p => p !== 'Home' && p !== 'Contact' && a.pages.includes(p)).map(title => ({
        title,
        path: `/${slugify(title)}`,
        blocks: [
            block('hero', { layout: 'centred', eyebrow: a.business, heading: title, text: '' }),
            block('text', { align: 'left', eyebrow: '', heading: title === 'About' ? `About ${a.business}` : title, body: PROMPTS[title] ?? 'Write a few paragraphs here.' }),
            ctaBlock()
        ]
    }))

    const contact: StarterPage[] = a.pages.includes('Contact')
        ? [{
                title: 'Contact',
                path: '/contact',
                blocks: [
                    block('hero', { layout: 'centred', eyebrow: a.business, heading: 'Get in touch', text: 'Call, email or send us a message and we’ll get back to you.' }),
                    block('contact', { eyebrow: '', heading: 'Contact details', email: a.email, phone: a.phone, address: a.town, hours: '', map: 'hide' }),
                    form()
                ]
            }]
        : []

    return [home, ...middle, ...contact]
}
