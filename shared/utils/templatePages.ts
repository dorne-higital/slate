import { slugify } from './slugify'
import { templateTitle, type HomeSection, type SiteTemplate } from './siteTemplates'

/**
 * Builds a new site's pages from its template (siteTemplates.ts): Home first, then the pages asked for (from
 * APPLICATION_PAGES), with Contact last. Words come from the owner where we have them, otherwise the template's.
 * `photos` are the starting photos already copied into the site's media (hero, about, work-1…4); any missing
 * slot just leaves that picture out.
 */
export interface StarterPage { title: string, path: string, blocks: Block[] }

export interface TemplatePageInput {
    template: SiteTemplate
    /** Business or site name */
    name: string
    /** Small label above the home heading, like "Plumber in Chester" */
    label: string
    /** Their own words about the business, if any */
    about: string
    email: string
    phone: string
    town: string
    formId: string
    photos: Partial<Record<string, { url: string, alt: string }>>
}

const block = (type: string, props: Record<string, unknown>): Block => ({ id: crypto.randomUUID(), type, props } as Block)

export function templatePages(input: TemplatePageInput, wanted: string[]): StarterPage[] {
    const { template: t, name, photos } = input
    const about = input.about.trim() || t.about
    const hasContact = wanted.includes('Contact')
    const contactPath = hasContact ? '/contact' : '/#contact'
    const pathOf = (page: string) => (page === 'Home' ? '/' : page === 'Contact' ? '/contact' : `/${slugify(templateTitle(t, page))}`)
    const has = (page: string) => wanted.includes(page)
    const work = ['work-1', 'work-2', 'work-3', 'work-4'].map(n => photos[n]).filter(Boolean) as { url: string, alt: string }[]

    // ── Blocks ──
    const banner = (heading: string, text = '') => block('hero', { layout: 'banner', eyebrow: name, heading, text, buttonLabel: '', buttonUrl: '', button2Label: '', button2Url: '', shape: 'point' })
    const cta = () => block('cta', { style: 'band', eyebrow: '', heading: t.cta.heading, text: t.cta.text, buttonLabel: t.cta.button, buttonUrl: contactPath, sectionBg: 'primary' })
    const servicesBlock = (count = t.services.length, eyebrow = 'What we do') => block('services', {
        eyebrow, heading: t.servicesHeading, intro: '', columns: '3',
        items: t.services.slice(0, count).map(s => ({ title: s.title, text: s.text, icon: '' }))
    })
    const aboutBlock = (link: boolean) => photos.about
        ? block('imageText', { imageSide: 'left', imageStyle: 'plain', eyebrow: 'About us', heading: `About ${name}`, body: about, ticks: '', buttonStyle: 'link', buttonLabel: link ? 'More about us' : '', buttonUrl: link ? pathOf('About') : '', imageUrl: photos.about.url, imageAlt: photos.about.alt })
        : block('text', { align: 'left', size: 'normal', eyebrow: 'About us', heading: `About ${name}`, body: about })
    const steps = () => block('steps', { eyebrow: 'How it works', heading: t.stepsHeading, intro: '', items: t.steps.map(s => ({ title: s.title, text: s.text })) })
    const gallery = (heading = '') => block('gallery', { eyebrow: '', heading, columns: '2', shape: 'wide', items: work.map(p => ({ url: p.url, alt: p.alt, caption: '' })) })
    // Placeholders, plainly so: never invented reviews
    const reviews = (count = 3) => block('reviews', {
        eyebrow: 'Reviews', heading: 'What customers say', layout: 'grid',
        items: Array.from({ length: count }, () => ({ quote: 'Paste a review from a real customer here. Their own words work best.', name: 'Customer’s name', role: 'Where they’re from', photo: '' }))
    })
    const menu = (heading = 'Our menu') => block('foodMenu', { eyebrow: '', heading, intro: '', menuId: '', layout: 'one', allergens: 'show', pictures: 'hide' })
    const hours = () => block('hoursMap', { eyebrow: 'Visit us', heading: 'Opening hours', map: 'embed' })
    const prices = () => block('details', { eyebrow: '', heading: '', layout: 'list', items: t.prices.map(p => ({ label: p.label, value: p.value, url: '' })) })
    // Their own job photos go in (Dan or the owner): the block asks for them until then
    const beforeAfter = () => block('beforeAfter', { eyebrow: 'Before and after', heading: 'See the difference', before: '', after: '', beforeLabel: 'Before', afterLabel: 'After', labelStyle: 'dark' })
    const faq = () => block('faq', { eyebrow: 'Questions', heading: 'Questions people ask', items: t.faqs })
    const form = (anchor = '') => block('form', { eyebrow: '', heading: t.form.heading, intro: t.form.intro, formId: input.formId, layout: 'two', labels: 'normal', sectionBg: 'soft', ...(anchor ? { sectionAnchor: anchor } : {}) })

    const homeSection = (s: HomeSection): Block[] => {
        switch (s) {
            case 'intro': return [block('text', { align: 'centre', size: 'large', eyebrow: '', heading: '', body: about })]
            case 'services': return [servicesBlock(3)]
            case 'about': return [aboutBlock(has('About'))]
            case 'work': return work.length ? [block('gallery', { eyebrow: t.key === 'shop' ? 'In the shop' : 'Our work', heading: t.key === 'shop' ? 'Take a look' : 'Recent work', columns: '4', shape: 'square', items: work.map(p => ({ url: p.url, alt: p.alt, caption: '' })) })] : []
            case 'portfolio': return work.length ? [block('portfolio', { eyebrow: 'Selected work', heading: 'Recent projects', intro: '', source: 'favourites', category: '', onlyFavourites: 'no', layout: 'square', columns: '2', captions: 'no', count: '', buttonLabel: has('Our work') ? 'See all our work' : '', buttonUrl: has('Our work') ? pathOf('Our work') : '' })] : []
            case 'menu': return [menu('On the menu')]
            case 'steps': return [steps()]
            case 'reviews': return [reviews()]
            case 'hours': return [hours()]
            case 'posts': return [block('latestPosts', { eyebrow: 'News', heading: 'Latest news', count: '3' })]
            case 'cta': return hasContact ? [cta()] : []
            case 'trust': return t.trust?.length ? [block('logos', { eyebrow: '', heading: '', style: 'tinted', items: t.trust.map(name => ({ name, logo: '', url: '' })) })] : []
            case 'beforeAfter': return [beforeAfter()]
            case 'faq': return [faq()]
        }
    }

    const hero = photos.hero
        ? block('hero', { layout: 'photo', eyebrow: input.label, heading: name, text: t.heroText, buttonLabel: t.cta.button, buttonUrl: contactPath, button2Label: '', button2Url: '', imageUrl: photos.hero.url, imageAlt: photos.hero.alt, shade: 'medium', overlay: 'black', overlayStyle: 'even', height: 'tall', shape: '' })
        : block('hero', { layout: 'centred', eyebrow: input.label, heading: name, text: t.heroText, buttonLabel: t.cta.button, buttonUrl: contactPath, button2Label: '', button2Url: '' })

    const home: StarterPage = {
        title: 'Home',
        path: '/',
        blocks: [hero, ...t.home.flatMap(homeSection), ...(hasContact ? [] : [form('contact')])]
    }

    // ── The other pages, each built for what it's for ──
    const content: Record<string, () => Block[]> = {
        'About': () => [banner(`About ${name}`), aboutBlock(false), steps(), cta()],
        'Services': () => [banner(templateTitle(t, 'Services')), servicesBlock(), steps(), cta()],
        'Prices': () => (t.key === 'food' ? [banner('Menu and prices'), menu('')] : [banner('Prices'), prices(), block('text', { align: 'left', size: 'normal', eyebrow: '', heading: '', body: t.pricesNote }), cta()]),
        'Our work': () => [banner(templateTitle(t, 'Our work'), 'A few recent favourites.'), ...(t.home.includes('beforeAfter') ? [beforeAfter()] : []), ...(t.key === 'studio' && work.length ? [block('portfolio', { eyebrow: '', heading: '', intro: '', source: 'favourites', category: '', onlyFavourites: 'no', layout: 'masonry', columns: '2', captions: 'no', count: '', buttonLabel: '', buttonUrl: '' })] : [gallery()]), cta()],
        'Reviews': () => [banner('Reviews', 'What our customers say.'), reviews(4), cta()],
        'Team': () => [banner('Meet the team'), block('team', { eyebrow: '', heading: '', intro: 'The people you’ll meet.', items: Array.from({ length: 3 }, () => ({ photo: '', name: 'Name', role: 'Their role', bio: 'A line about them and what they love doing.' })) }), cta()],
        'FAQs': () => [banner('Questions people ask'), block('faq', { eyebrow: '', heading: '', items: t.faqs }), cta()],
        'Blog': () => [banner(templateTitle(t, 'Blog'), 'News and updates.'), block('latestPosts', { eyebrow: '', heading: '', count: '9' })],
        'Bookings': () => [banner(templateTitle(t, 'Bookings')), block('booking', { eyebrow: '', heading: 'Pick a time', intro: 'Choose a time that suits you.' }), steps(), form()],
        'Shop or menu': () => (t.key === 'food'
            ? [banner('Our menu'), menu(''), cta()]
            : [banner(templateTitle(t, 'Shop or menu')), block('text', { align: 'left', size: 'normal', eyebrow: '', heading: 'What we sell', body: 'Tell people what they’ll find, with a few favourites below. If you sell online too, add a button to your online shop.' }), gallery(), cta()])
    }

    const middle = wanted.filter(p => p !== 'Home' && p !== 'Contact' && content[p]).map(page => ({ title: templateTitle(t, page), path: pathOf(page), blocks: content[page]!() }))

    const contact: StarterPage[] = hasContact
        ? [{
                title: templateTitle(t, 'Contact'),
                path: '/contact',
                blocks: [
                    banner(templateTitle(t, 'Contact') === 'Contact' ? 'Get in touch' : templateTitle(t, 'Contact'), 'Call, email or send us a message and we’ll get back to you.'),
                    t.premises
                        ? hours()
                        : block('contact', { eyebrow: '', heading: 'Contact details', email: input.email, phone: input.phone, address: input.town, hours: '', map: 'hide' }),
                    form()
                ]
            }]
        : []

    return [home, ...middle, ...contact]
}
