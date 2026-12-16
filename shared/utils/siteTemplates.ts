/**
 * Starting templates: what a new site looks like for each kind of business (shared/utils/businessTypes.ts maps the
 * 45 kinds onto these). The words are sensible starting points for Dan or the owner to make their own; nothing here
 * claims facts about a real business (no made-up reviews, prices to check, prompts where only they know the answer).
 * templatePages.ts turns a template into pages; createSite copies its starting photos (starterPhotos.ts) into the site.
 */
import type { FormFieldKind } from './forms'

export type TemplateKey = 'trade' | 'food' | 'shop' | 'beauty' | 'health' | 'professional' | 'studio' | 'club' | 'pet'

/** What goes on the home page, in order, after the hero */
export type HomeSection = 'intro' | 'services' | 'about' | 'work' | 'portfolio' | 'menu' | 'steps' | 'reviews' | 'hours' | 'posts' | 'cta' | 'trust' | 'beforeAfter' | 'faq'

export interface SiteTemplate {
    key: TemplateKey
    name: string
    /** One line for pickers */
    blurb: string
    /** Pages for sites made without Get started (sign-up, "New site"), from APPLICATION_PAGES, Home first */
    pages: string[]
    /** Page titles that read better for this kind of business ("Services" → "Treatments") */
    titles: Partial<Record<string, string>>
    /** Hero line when there's nothing from the owner yet */
    heroText: string
    /** About us, when they haven't told us */
    about: string
    home: HomeSection[]
    servicesHeading: string
    services: { title: string, text: string }[]
    stepsHeading: string
    steps: { title: string, text: string }[]
    faqs: { question: string, answer: string }[]
    /** A sample price list, to be checked and changed */
    prices: { label: string, value: string }[]
    pricesNote: string
    cta: { heading: string, text: string, button: string }
    /** Customers visit: opening hours and a map instead of contact details alone */
    premises: boolean
    form: { name: string, heading: string, intro: string }
    /** Questions added to the contact form, after name, email and phone */
    formExtras: { label: string, kind: FormFieldKind, required: boolean, options?: string[], range?: boolean }[]
    /** Short reasons to trust them, shown as tags under the hero ('trust' home section): to check with the owner */
    trust?: string[]
    /** Food: a menu made with the site, so the Menu block has something to show */
    sampleMenu?: { name: string, items: { name: string, description: string, price: number }[] }[]
}

export function findTemplate(key: string | null | undefined): SiteTemplate {
    const k = key === 'practice' ? 'health' : key
    return SITE_TEMPLATES.find(t => t.key === k) ?? SITE_TEMPLATES[0]!
}

/** A page's title for this template */
export const templateTitle = (t: SiteTemplate, page: string) => t.titles[page] ?? page

// Kept last: Nuxt's auto-import scanner drops exports that follow an exported array literal
export const SITE_TEMPLATES: SiteTemplate[] = [
    {
        key: 'trade',
        name: 'Trades and home services',
        blurb: 'Services, photos of your work, reviews and a quote form',
        pages: ['Home', 'Services', 'Our work', 'Reviews', 'Contact'],
        titles: { Contact: 'Get a quote' },
        heroText: 'Reliable work, a clear price up front and a free quote. Tell us about the job and we’ll get back to you quickly.',
        about: 'We’re a local business that takes pride in doing the job properly: turning up when we say we will, keeping things tidy and explaining what we’re doing as we go. Most of our work comes from people who’ve been recommended to us.',
        // Built to win quote requests: trust, what they do, who they are, proof (before and after, recent work), how it works, reviews, questions
        home: ['trust', 'services', 'about', 'beforeAfter', 'work', 'steps', 'reviews', 'faq', 'cta'],
        trust: ['Fully insured', 'Free written quotes', 'Work guaranteed', 'Local and recommended'],
        servicesHeading: 'How we can help',
        services: [
            { title: 'Repairs', text: 'Quick, lasting fixes, with the cause explained so it doesn’t happen again.' },
            { title: 'New installations', text: 'Fitted properly, tested, and the area left clean and tidy.' },
            { title: 'Servicing and maintenance', text: 'Regular checks that keep things running and catch problems early.' },
            { title: 'Free quotes', text: 'A clear, written price before any work starts, so there are no surprises.' },
            { title: 'Urgent jobs', text: 'When something can’t wait, call us and we’ll do our best to get to you quickly.' },
            { title: 'Insurance and guarantees', text: 'Tell customers about your insurance, qualifications and any guarantee you give.' }
        ],
        stepsHeading: 'From first call to job done',
        steps: [
            { title: 'Tell us about the job', text: 'Send a message with a photo or two, or give us a call.' },
            { title: 'Get a clear quote', text: 'We visit if needed, then send a written price with no hidden extras.' },
            { title: 'Job done properly', text: 'We turn up when we say, do the work and leave everything tidy.' }
        ],
        faqs: [
            { question: 'Do you charge for quotes?', answer: 'Say whether your quotes are free, and how quickly you usually send one.' },
            { question: 'Which areas do you cover?', answer: 'List the towns and areas you travel to, so people know you’ll come out to them.' },
            { question: 'Are you insured?', answer: 'Give your insurance and any trade memberships or qualifications here.' },
            { question: 'How do I pay?', answer: 'Say how and when you take payment: bank transfer, card or cash, and whether you take a deposit.' }
        ],
        prices: [
            { label: 'Call-out and first hour', value: 'From £60' },
            { label: 'Each hour after that', value: 'From £40' },
            { label: 'Free quote visit', value: 'Free' }
        ],
        pricesNote: 'Every job is different, so these are a guide. Get in touch for an exact, written quote.',
        cta: { heading: 'Need a quote?', text: 'Tell us about the job and we’ll get back to you with a price.', button: 'Get a free quote' },
        premises: false,
        form: { name: 'Get a quote', heading: 'Tell us about the job', intro: 'A photo or two helps us give you an accurate price.' },
        formExtras: [{ label: 'Postcode of the job', kind: 'text', required: false }, { label: 'Photos of the job', kind: 'files', required: false }]
    },
    {
        key: 'food',
        name: 'Food and drink',
        blurb: 'Your menu, opening hours, a map and table bookings',
        pages: ['Home', 'Shop or menu', 'About', 'Bookings', 'Contact'],
        titles: { 'Shop or menu': 'Menu', 'Bookings': 'Book a table', 'Services': 'What we do' },
        heroText: 'Good food, a warm welcome and somewhere you’ll want to come back to.',
        about: 'We’re an independent, local place serving food we’re proud of. Tell people your story here: how you started, where your ingredients come from and what makes a visit special.',
        home: ['about', 'menu', 'hours', 'cta'],
        servicesHeading: 'Come and see us',
        services: [
            { title: 'Breakfast and brunch', text: 'Say when you serve it and what people come back for.' },
            { title: 'Lunch', text: 'Quick or leisurely, with daily specials worth the trip.' },
            { title: 'Evening meals', text: 'Your evening menu, and the nights you’re open.' },
            { title: 'Takeaway', text: 'How people can order to take away or collect.' },
            { title: 'Private hire', text: 'Birthdays, parties and work dos: what you can host.' },
            { title: 'Gift vouchers', text: 'A present for someone who loves eating out.' }
        ],
        stepsHeading: 'Booking a table',
        steps: [
            { title: 'Choose a day and time', text: 'Tell us when you’d like to come.' },
            { title: 'Tell us who’s coming', text: 'How many of you, and any allergies or high chairs we should know about.' },
            { title: 'We’ll confirm', text: 'We reply to confirm your table, usually the same day.' }
        ],
        faqs: [
            { question: 'Do you cater for allergies?', answer: 'Allergens are listed on our menu. Tell us about any allergy when you book or order and we’ll help you choose.' },
            { question: 'Do I need to book?', answer: 'Say whether you take walk-ins, and when booking is a good idea.' },
            { question: 'Are children and dogs welcome?', answer: 'Let people know if you have high chairs, a children’s menu or a dog-friendly area.' },
            { question: 'Is there parking?', answer: 'Say where people can park, and how easy you are to reach on foot or by bus.' }
        ],
        prices: [
            { label: 'Breakfast', value: 'From £6' },
            { label: 'Lunch', value: 'From £9' },
            { label: 'Children’s meals', value: 'From £5' }
        ],
        pricesNote: 'See our full menu for prices, allergens and today’s specials.',
        cta: { heading: 'Book a table', text: 'Tell us when you’d like to come and we’ll save you a seat.', button: 'Book a table' },
        premises: true,
        form: { name: 'Book a table', heading: 'Book a table', intro: 'Send us a request and we’ll confirm your table.' },
        formExtras: [
            { label: 'Date and time', kind: 'text', required: true },
            { label: 'Number of people', kind: 'text', required: true }
        ],
        sampleMenu: [
            { name: 'Starters', items: [
                { name: 'Soup of the day', description: 'With warm bread and butter.', price: 650 },
                { name: 'Something to share', description: 'Change these to your own dishes, with a line about each.', price: 900 }
            ] },
            { name: 'Mains', items: [
                { name: 'Your signature dish', description: 'What it is, and why people order it again.', price: 1500 },
                { name: 'A vegetarian main', description: 'Tick “Suitable for” so people can find it.', price: 1300 },
                { name: 'Something lighter', description: 'A salad, sandwich or smaller plate.', price: 950 }
            ] },
            { name: 'Desserts', items: [
                { name: 'Pudding of the day', description: 'Ask what we’ve made today.', price: 600 }
            ] }
        ]
    },
    {
        key: 'shop',
        name: 'Shops and makers',
        blurb: 'What you sell, opening hours, a map and how to buy',
        pages: ['Home', 'Shop or menu', 'About', 'Contact'],
        titles: { 'Shop or menu': 'Shop' },
        heroText: 'Lovely things, chosen with care. Come and see us, or get in touch to order.',
        about: 'We’re an independent, local shop. Tell people your story here: what you sell, where it comes from and why you love it.',
        home: ['about', 'work', 'hours', 'cta'],
        servicesHeading: 'What we offer',
        services: [
            { title: 'In the shop', text: 'What people will find when they come through the door.' },
            { title: 'Local and handmade', text: 'The makers and suppliers you work with.' },
            { title: 'Orders and commissions', text: 'Something special, made or found to order.' },
            { title: 'Click and collect', text: 'Order ahead and pick it up when it suits you.' },
            { title: 'Gift wrapping', text: 'Beautifully wrapped and ready to give.' },
            { title: 'Gift cards', text: 'Let them choose something for themselves.' }
        ],
        stepsHeading: 'Ordering from us',
        steps: [
            { title: 'Tell us what you’re after', text: 'Send a message, or pop in and ask.' },
            { title: 'We’ll check and confirm', text: 'We let you know what we have, the price and when it’s ready.' },
            { title: 'Collect or delivery', text: 'Pick it up from the shop, or ask about delivery.' }
        ],
        faqs: [
            { question: 'Can I order online?', answer: 'Say how people can order: by message, by phone, or through your online shop if you have one.' },
            { question: 'Do you deliver?', answer: 'Say whether you deliver, where to and what it costs.' },
            { question: 'Can I return something?', answer: 'Explain your returns policy in a line or two.' },
            { question: 'Do you take card?', answer: 'List the ways people can pay.' }
        ],
        prices: [
            { label: 'Gift wrapping', value: '£3' },
            { label: 'Local delivery', value: 'From £5' },
            { label: 'Gift cards', value: 'From £10' }
        ],
        pricesNote: 'Prices in the shop may change with the seasons. Ask us about anything you can’t see.',
        cta: { heading: 'Come and see us', text: 'Pop in, or send us a message and we’ll help you find what you’re after.', button: 'Get in touch' },
        premises: true,
        form: { name: 'Contact', heading: 'Send us a message', intro: 'Questions, orders or something special: we’ll get back to you soon.' },
        formExtras: []
    },
    {
        key: 'beauty',
        name: 'Hair and beauty',
        blurb: 'Treatments, prices, your team and online booking',
        pages: ['Home', 'Services', 'Prices', 'Team', 'Bookings', 'Contact'],
        titles: { 'Services': 'Treatments', 'Bookings': 'Book', 'Shop or menu': 'Shop' },
        heroText: 'Relax, unwind and leave feeling your best. Book online in a minute.',
        about: 'We’re a friendly, independent salon where you’ll always get time, care and honest advice. Tell people what makes a visit to you special.',
        home: ['services', 'about', 'work', 'reviews', 'cta'],
        servicesHeading: 'Treatments',
        services: [
            { title: 'Cut and style', text: 'A cut that suits you, finished the way you like it.' },
            { title: 'Colour', text: 'From a refresh to something new, with a skin test first.' },
            { title: 'Nails', text: 'Manicures, pedicures and gel that lasts.' },
            { title: 'Brows and lashes', text: 'Shaping, tinting and lifts.' },
            { title: 'Facials and skin', text: 'Treatments matched to your skin.' },
            { title: 'Special occasions', text: 'Weddings, proms and parties, on the day or a trial first.' }
        ],
        stepsHeading: 'Your visit',
        steps: [
            { title: 'Book a time', text: 'Online, by message or by phone, whatever’s easiest.' },
            { title: 'Talk it through', text: 'We chat about what you’d like before we start.' },
            { title: 'Relax', text: 'Sit back, and leave looking and feeling great.' }
        ],
        faqs: [
            { question: 'Do I need a patch test?', answer: 'Say when a patch test is needed, how long before your appointment, and how to book one.' },
            { question: 'What if I need to cancel?', answer: 'Explain how much notice you need, and any deposit or charge for missed appointments.' },
            { question: 'Is there parking?', answer: 'Say where people can park and how to find you.' },
            { question: 'Do you sell gift vouchers?', answer: 'Say whether you do, and how to buy one.' }
        ],
        prices: [
            { label: 'Cut and finish', value: 'From £35' },
            { label: 'Colour', value: 'From £60' },
            { label: 'Manicure', value: 'From £25' },
            { label: 'Brow shape and tint', value: 'From £15' }
        ],
        pricesNote: 'Prices depend on length and time. We’ll confirm yours when you book.',
        cta: { heading: 'Ready for some time for you?', text: 'Book online in a minute, or send us a message.', button: 'Book now' },
        premises: true,
        form: { name: 'Book', heading: 'Ask for an appointment', intro: 'Tell us what you’d like and when suits you, and we’ll confirm.' },
        formExtras: [
            { label: 'Which treatment?', kind: 'text', required: false },
            { label: 'Days and times that suit you', kind: 'text', required: false }
        ]
    },
    {
        key: 'health',
        name: 'Health and wellbeing',
        blurb: 'Treatments, how it works, your team and bookings',
        pages: ['Home', 'Services', 'About', 'Team', 'FAQs', 'Bookings', 'Contact'],
        titles: { 'Services': 'Treatments', 'Bookings': 'Book', 'Shop or menu': 'Shop' },
        heroText: 'Expert, friendly care to help you feel better and stay that way.',
        about: 'We help people feel better, move better and live well. Tell people about your training, your approach and what they can expect when they come to see you.',
        home: ['services', 'steps', 'about', 'reviews', 'cta'],
        servicesHeading: 'How we can help',
        services: [
            { title: 'First appointment', text: 'A full assessment and a clear plan, so you know where you stand.' },
            { title: 'Follow-up sessions', text: 'Treatment and support as you make progress.' },
            { title: 'Treatment plans', text: 'A plan made for you, with things you can do at home.' },
            { title: 'Online sessions', text: 'Advice and follow-ups by video, wherever you are.' },
            { title: 'Home visits', text: 'Care in your own home, if getting out is hard.' },
            { title: 'Classes and groups', text: 'Small groups to keep you moving and motivated.' }
        ],
        stepsHeading: 'How it works',
        steps: [
            { title: 'Book a first appointment', text: 'Pick a time online, or get in touch with any questions first.' },
            { title: 'We listen and assess', text: 'We talk through what’s going on and find the cause.' },
            { title: 'A plan that suits you', text: 'Treatment and advice that fit around your life.' }
        ],
        faqs: [
            { question: 'Do I need a referral?', answer: 'Say whether people can book directly, or need a referral from their GP.' },
            { question: 'What happens at the first appointment?', answer: 'Explain what you’ll do, how long it takes and what to wear or bring.' },
            { question: 'Can I claim on my health insurance?', answer: 'List the insurers you’re registered with, if any.' },
            { question: 'What if I need to cancel?', answer: 'Explain how much notice you need, and any charge for missed appointments.' }
        ],
        prices: [
            { label: 'First appointment', value: 'From £55' },
            { label: 'Follow-up session', value: 'From £45' },
            { label: 'Online session', value: 'From £40' }
        ],
        pricesNote: 'Check these and change them to your own prices before you publish.',
        cta: { heading: 'Ready to feel better?', text: 'Book a first appointment, or send us a question.', button: 'Book an appointment' },
        premises: true,
        form: { name: 'Book', heading: 'Ask for an appointment', intro: 'Tell us a little about what’s going on and when suits you. Please don’t include detailed medical information here.' },
        formExtras: [{ label: 'Days and times that suit you', kind: 'text', required: false }]
    },
    {
        key: 'professional',
        name: 'Professional services',
        blurb: 'Services, how you work, FAQs and a consultation form',
        pages: ['Home', 'Services', 'About', 'FAQs', 'Contact'],
        titles: {},
        heroText: 'Clear, friendly advice from people who take the time to understand you.',
        about: 'We help local people and businesses with straightforward advice and no jargon. Tell people about your experience, your qualifications and who you work with.',
        home: ['services', 'steps', 'about', 'reviews', 'cta'],
        servicesHeading: 'How we can help',
        services: [
            { title: 'A free first chat', text: 'Tell us what you need and we’ll tell you how we can help.' },
            { title: 'Ongoing support', text: 'Someone to call on throughout the year.' },
            { title: 'One-off projects', text: 'A clear scope, a clear price and a set finish date.' },
            { title: 'Advice by phone or video', text: 'Quick answers without leaving your desk.' },
            { title: 'Fixed-fee packages', text: 'Know what you’ll pay before we start.' },
            { title: 'For businesses and individuals', text: 'Say who you work with, and the kind of help they get.' }
        ],
        stepsHeading: 'Working with us',
        steps: [
            { title: 'A free first chat', text: 'We talk through what you need, with no obligation.' },
            { title: 'A clear proposal', text: 'What we’ll do, by when, and what it costs.' },
            { title: 'We get to work', text: 'Keeping you updated and on track throughout.' }
        ],
        faqs: [
            { question: 'How much do you charge?', answer: 'Explain how you price your work: fixed fees, hourly rates or packages.' },
            { question: 'Who do you work with?', answer: 'Describe the people and businesses you help most.' },
            { question: 'Can we meet online?', answer: 'Say whether you meet in person, by phone or by video.' },
            { question: 'How quickly can you start?', answer: 'Give a sense of your current waiting time.' }
        ],
        prices: [
            { label: 'First chat', value: 'Free' },
            { label: 'Hourly rate', value: 'From £60' },
            { label: 'Monthly support', value: 'From £150' }
        ],
        pricesNote: 'Check these and change them to your own prices before you publish.',
        cta: { heading: 'Let’s talk', text: 'Book a free first chat and find out how we can help.', button: 'Book a free chat' },
        premises: false,
        form: { name: 'Contact', heading: 'Tell us what you need', intro: 'We’ll get back to you within a working day.' },
        formExtras: []
    },
    {
        key: 'studio',
        name: 'Creative studios',
        blurb: 'Your portfolio, what you do and an enquiry form',
        pages: ['Home', 'Our work', 'About', 'Contact'],
        titles: { 'Our work': 'Work' },
        heroText: 'Thoughtful, creative work for people and businesses who care about the details.',
        about: 'We’re a small, independent studio. Tell people how you work, what you’re known for and the kind of projects you love.',
        home: ['portfolio', 'about', 'services', 'cta'],
        servicesHeading: 'What we do',
        services: [
            { title: 'Branding', text: 'Names, logos and a look that feels like you.' },
            { title: 'Photography', text: 'Portraits, products, places and events.' },
            { title: 'Websites', text: 'Clear, fast sites that are easy to keep up to date.' },
            { title: 'Video', text: 'Short films and clips for your website and social media.' },
            { title: 'Print', text: 'Signs, menus, leaflets and packaging.' },
            { title: 'Ongoing support', text: 'A creative partner you can call on.' }
        ],
        stepsHeading: 'How we work',
        steps: [
            { title: 'Chat', text: 'We talk about what you need and what you love.' },
            { title: 'Plan', text: 'A clear plan, timeline and price.' },
            { title: 'Create', text: 'We make it, sharing as we go, until it’s right.' }
        ],
        faqs: [
            { question: 'How much does a project cost?', answer: 'Give a sense of your prices, or explain how you work out a quote.' },
            { question: 'How long does it take?', answer: 'Say how long a typical project takes, and how soon you can start.' },
            { question: 'Where are you based?', answer: 'Say where you work from, and whether you travel.' },
            { question: 'Who owns the work?', answer: 'Explain what clients own and can use when the project’s done.' }
        ],
        prices: [
            { label: 'Half day', value: 'From £250' },
            { label: 'Full day', value: 'From £450' },
            { label: 'Projects', value: 'Ask for a quote' }
        ],
        pricesNote: 'Check these and change them to your own prices before you publish.',
        cta: { heading: 'Got a project in mind?', text: 'Tell us about it and we’ll get back to you within a couple of days.', button: 'Start a project' },
        premises: false,
        form: { name: 'Contact', heading: 'Tell us about your project', intro: 'What you need, when by, and any budget you have in mind.' },
        formExtras: []
    },
    {
        key: 'club',
        name: 'Clubs and community',
        blurb: 'What you do, news and events, and how to get involved',
        pages: ['Home', 'About', 'Services', 'Blog', 'Contact'],
        titles: { 'Services': 'What we do', 'Blog': 'News', 'Contact': 'Get involved' },
        heroText: 'A friendly, welcoming group for everyone. Come along and get involved.',
        about: 'We’re a volunteer-run group that’s been bringing people together locally. Tell people your story, who you’re for and what you’re proud of.',
        home: ['about', 'services', 'posts', 'cta'],
        servicesHeading: 'What we do',
        services: [
            { title: 'Regular sessions', text: 'Say when and where you meet, and who it’s for.' },
            { title: 'Events', text: 'Fixtures, fundraisers and get-togethers through the year.' },
            { title: 'Juniors and families', text: 'What you offer for younger members.' },
            { title: 'Membership', text: 'How to join, and what it costs.' },
            { title: 'Volunteering', text: 'Ways to help, from an hour a month to joining the committee.' },
            { title: 'Supporting us', text: 'Donations, sponsorship and fundraising.' }
        ],
        stepsHeading: 'Getting involved',
        steps: [
            { title: 'Come along', text: 'Drop in to a session or event and meet everyone.' },
            { title: 'Say hello', text: 'Tell us you’re interested and we’ll show you around.' },
            { title: 'Join in', text: 'Become a member, volunteer or come as often as you like.' }
        ],
        faqs: [
            { question: 'Can I come along and try it?', answer: 'Say whether new people can drop in, and what to bring.' },
            { question: 'How much does it cost?', answer: 'Give your membership fees or session prices, and any concessions.' },
            { question: 'How can I help?', answer: 'List the ways people can volunteer or support you.' },
            { question: 'Are you a registered charity?', answer: 'Give your charity number if you have one.' }
        ],
        prices: [
            { label: 'Adult membership', value: '£40 a year' },
            { label: 'Juniors', value: '£20 a year' },
            { label: 'Taster session', value: 'Free' }
        ],
        pricesNote: 'Check these and change them to your own fees before you publish.',
        cta: { heading: 'Get involved', text: 'Come along, join, volunteer or support us. We’d love to hear from you.', button: 'Get involved' },
        premises: false,
        form: { name: 'Get involved', heading: 'Get in touch', intro: 'Tell us how you’d like to get involved and we’ll be in touch.' },
        formExtras: []
    },
    {
        key: 'pet',
        name: 'Pet care',
        blurb: 'Walks, sitting, boarding or grooming, with your insurance up front and an enquiry form',
        pages: ['Home', 'Services', 'Prices', 'About', 'Contact'],
        titles: { Contact: 'Enquire' },
        heroText: 'Friendly, reliable care for your dog or cat while you’re at work or away. Local, insured, and happy to meet you first.',
        about: 'We’re a local, animal-loving business looking after other people’s pets as if they were our own. Every new customer starts with a meet and greet, so you know exactly who’s caring for them, and we keep to their routine while you’re away.',
        // Built to win enquiries from nervous owners: trust first, what they offer, who they are, pets in their care, how it works, reviews, questions
        home: ['trust', 'services', 'about', 'work', 'steps', 'reviews', 'faq', 'cta'],
        trust: ['Fully insured', 'DBS checked', 'Pet first aid trained', 'Licensed by the council'],
        servicesHeading: 'How we can help',
        services: [
            { title: 'Dog walking', text: 'Solo or small group walks, on the days and at the times you need.' },
            { title: 'Home boarding', text: 'A home from home while you’re away, keeping to their routine.' },
            { title: 'Pet sitting', text: 'We stay in your home, so your pets stay in theirs.' },
            { title: 'Drop-in visits', text: 'Feeding, fresh water, a cuddle and a clean litter tray for cats and small pets.' },
            { title: 'Puppy and older dog care', text: 'Short, gentle visits for puppies learning the ropes and older dogs taking it easy.' },
            { title: 'Grooming', text: 'A bath, brush and tidy, or a full groom. Say what you offer here.' }
        ],
        stepsHeading: 'From first message to first visit',
        steps: [
            { title: 'Tell us about your pet', text: 'Send an enquiry with their details and the dates or days you need.' },
            { title: 'Meet and greet', text: 'We meet you and your pet, talk through their routine and answer your questions.' },
            { title: 'Booked in', text: 'We confirm the dates, and your pet is in safe hands.' }
        ],
        faqs: [
            { question: 'Are you insured and DBS checked?', answer: 'Give your insurance, DBS check and any pet first aid training here.' },
            { question: 'Are you licensed?', answer: 'If you board dogs or run day care, give your council licence number and star rating.' },
            { question: 'Can we meet you first?', answer: 'Say how your meet and greet works, and whether it’s free.' },
            { question: 'Which areas do you cover?', answer: 'List the towns and areas you cover, so owners know you can come to them.' },
            { question: 'What if my dog doesn’t get on with other dogs?', answer: 'Say whether you offer solo walks or stays, and how you look after nervous or reactive dogs.' }
        ],
        prices: [
            { label: 'Group walk, 1 hour', value: 'From £12' },
            { label: 'Solo walk, 1 hour', value: 'From £15' },
            { label: 'Drop-in visit', value: 'From £10' },
            { label: 'Home boarding, per night', value: 'From £30' }
        ],
        pricesNote: 'Discounts for regular walks and for more than one pet. Get in touch to check availability.',
        cta: { heading: 'Need a hand with your pet?', text: 'Tell us about them and the dates you need, and we’ll arrange a meet and greet.', button: 'Send an enquiry' },
        premises: false,
        form: { name: 'Enquiry', heading: 'Tell us about your pet', intro: 'The more you tell us, the quicker we can say yes.' },
        formExtras: [
            { label: 'What do you need?', kind: 'select', required: false, options: ['Dog walking', 'Home boarding', 'Pet sitting', 'Drop-in visits', 'Grooming', 'Something else'] },
            { label: 'Your pet’s name, breed and age', kind: 'text', required: false },
            { label: 'Dates needed', kind: 'date', required: false, range: true }
        ]
    }
]
