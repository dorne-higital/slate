// Builds Connelly Upholstery's site (moved from their old Nuxt + Storyblok site) as a Slate site, owned by the platform
// admin until it's handed over. Photos come from a folder of web-sized copies (see PHOTOS below).
//
//   node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/sites/connelly.ts <photo folder>            (dev)
//   node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/sites/connelly.ts <photo folder> --prod     (live)
//
// Refuses to run if the site already exists; add --replace to delete it and build it again (dev only).
// Then put it on its own account for handing over: scripts/sites/give-site.ts
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { neon } from '@neondatabase/serverless'
import { cleanBlocks, newBlock, safeUrl } from '../../shared/utils/blockTypes'
import { cleanBusinessDetails } from '../../shared/utils/businessDetails'
import { findGoogleFont, fontCss } from '../../shared/utils/fontCatalogue'
import { GOOGLE_FONTS_RAW } from '../../shared/utils/googleFonts'
import { cleanFormInput } from '../../shared/utils/forms'
import { cleanTheme } from '../../shared/utils/siteTheme'

// Shared code expects Nuxt's auto-imports
Object.assign(globalThis, { safeUrl, GOOGLE_FONTS_RAW })

const prod = process.argv.includes('--prod')
const replace = process.argv.includes('--replace')
const folder = process.argv.slice(2).find(a => !a.startsWith('--'))
if (!folder) throw new Error('Give the folder of web-sized photos')
if (prod && replace) throw new Error('--replace is for the dev database only')
const url = prod ? process.env.PROD_DATABASE_URL_UNPOOLED : process.env.NUXT_DATABASE_URL
if (!url) throw new Error(prod ? 'PROD_DATABASE_URL_UNPOOLED is not set' : 'NUXT_DATABASE_URL is not set')
const sql = neon(url)
const SLUG = 'connelly-upholstery'
const id = () => crypto.randomUUID()

// ── Photos: file, description, portfolio category and whether it's a favourite ──
const PHOTOS: { file: string, alt: string, category?: 'Domestic' | 'Business', favourite?: boolean }[] = [
    { file: 'white-logo.png', alt: 'Connelly Upholstery' },
    { file: 'building.jpg', alt: 'The Connelly Upholstery workshop at Bewsey Business Centre, Warrington' },
    { file: 'office_space_2.jpg', alt: 'Our showroom, with fabric samples on the walls and a pool table' },
    { file: 'floral-chairr.jpg', alt: 'A wingback chair re-covered in a dark floral fabric', category: 'Domestic', favourite: true },
    { file: 'colourful-floral.jpg', alt: 'An armchair in a bright floral fabric', category: 'Domestic', favourite: true },
    { file: 'green-chair.jpg', alt: 'An armchair re-covered in green fabric', category: 'Domestic', favourite: true },
    { file: 'yellow-floral-2-seater.jpg', alt: 'A two-seater sofa in a yellow floral fabric', category: 'Domestic', favourite: true },
    { file: 'rocking-chair.jpg', alt: 'A rocking chair with new upholstery', category: 'Domestic', favourite: true },
    { file: 'benches-business.jpg', alt: 'Mustard buttoned booth seating in a restaurant', category: 'Business', favourite: true },
    { file: 'grey-chair.jpg', alt: 'An armchair re-covered in grey fabric', category: 'Domestic' },
    { file: 'white-arm-chair.jpg', alt: 'A white armchair with new upholstery', category: 'Domestic' },
    { file: 'white-rocker.jpg', alt: 'A white rocking chair with new upholstery', category: 'Domestic' },
    { file: 'pattern-2-seater.jpg', alt: 'A two-seater sofa in a patterned fabric', category: 'Domestic' },
    { file: 'lux-green-chair.jpg', alt: 'An armchair in rich green velvet', category: 'Domestic' },
    { file: 'collage-pics.jpg', alt: 'Art deco club chairs re-covered in a green and cream check, with the fabrics used', category: 'Domestic' },
    { file: 'buckle-footstool.jpg', alt: 'A storage footstool in leather and tweed with buckle straps', category: 'Domestic' },
    { file: 'blue-booth-seating.jpg', alt: 'Blue booth seating for a business', category: 'Business' },
    { file: 'business-booth.jpg', alt: 'Booth seating made for a business', category: 'Business' },
    { file: 'business_booths.jpg', alt: 'Grey fluted booth seating in a bar', category: 'Business' },
    { file: 'business_chairs.jpg', alt: 'Grey booth seating fitted along the windows of a bar', category: 'Business' }
]

const existing = await sql`select id from sites where slug = ${SLUG}`
if (existing.length && !replace) throw new Error(`${SLUG} already exists. Use --replace (dev only) to rebuild it.`)
if (existing.length) {
    await sql`delete from sites where slug = ${SLUG}`
    console.log('Deleted the old copy')
}
const [admin] = await sql`select id from "user" where is_platform_admin order by created_at limit 1`
if (!admin) throw new Error('No platform admin found')
const siteId = id()

// ── Media: stored files and library rows ──
const media: Record<string, { url: string, alt: string }> = {}
const mediaRows: unknown[] = []
for (const p of PHOTOS) {
    const path = join(folder, p.file)
    const data = readFileSync(path)
    const ext = p.file.endsWith('.png') ? 'png' : 'jpg'
    const mediaId = id()
    const key = `${siteId}/${mediaId}.${ext}`
    const dims = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', path]).toString()
    const width = Number(/pixelWidth: (\d+)/.exec(dims)?.[1]) || null
    const height = Number(/pixelHeight: (\d+)/.exec(dims)?.[1]) || null
    if (prod) {
        // Nitro's storage keeps "a/b" as "a:b" in R2, so files put there directly must use the same name
        execFileSync('npx', ['wrangler', 'r2', 'object', 'put', `slate-media/${key.replace(/\//g, ':')}`, '--file', path, '--content-type', ext === 'png' ? 'image/png' : 'image/jpeg', '--remote'], { stdio: 'ignore', env: { ...process.env, CI: 'true' } })
    } else {
        mkdirSync(join('.data/media', siteId), { recursive: true })
        writeFileSync(join('.data/media', key), data)
    }
    mediaRows.push({ id: mediaId, key, filename: p.file, type: ext === 'png' ? 'image/png' : 'image/jpeg', size: data.length, width, height, alt: p.alt, favourite: !!p.favourite, categories: p.category ? [p.category] : [] })
    media[p.file] = { url: `/media/${key}`, alt: p.alt }
    process.stdout.write('.')
}
console.log(` ${PHOTOS.length} photos stored`)
const img = (file: string) => media[file]!

// ── Look: their colours and fonts, white logo on a dark header and footer ──
const theme = cleanTheme({
    primary: '#885219', dark: '#252323', background: '#FEFCFB', soft: '#F4EEE8', text: '#3B3634', accent: '#885219',
    headingFont: 'Playfair Display', bodyFont: 'Inter', corners: 'soft',
    logo: img('white-logo.png').url, logoOnDark: img('white-logo.png').url, logoHeight: 40,
    headerColour: 'dark', headerSticky: true, footerColour: 'dark', footerStyle: 'simple', footerDetails: true
})
for (const key of ['headingFont', 'bodyFont'] as const) {
    const f = findGoogleFont(theme[key])
    if (f) Object.assign(theme, { [`${key}Css`]: fontCss(f), [`${key}Kind`]: f.kind })
}
const business = cleanBusinessDetails({
    email: 'enquiries@connellyupholstery.co.uk',
    address: 'Unit 5, Bewsey Business Centre\nBewsey Road\nWarrington\nWA5 0JU',
    hoursNote: 'Workshop hours may vary, so please get in touch before visiting.'
})

// ── The contact form, with photo uploads ──
const formId = id()
const form = cleanFormInput({
    name: 'Get in touch',
    fields: [
        { label: 'Your name', kind: 'text', required: true },
        { label: 'Email address', kind: 'email', required: true },
        { label: 'Contact number', kind: 'phone', required: false },
        { label: 'Where are you located?', kind: 'text', required: false },
        { label: 'Message', kind: 'textarea', required: true },
        { label: 'Photos of your furniture', kind: 'files', required: false }
    ],
    submitLabel: 'Send',
    successMessage: 'Thanks, we’ve got your message and photos. We’ll be in touch soon with a price guide.'
})

// ── Pages ──
const b = (type: string, props: Record<string, unknown> = {}) => ({ id: id(), type, props: { ...newBlock(type).props, ...props } })
const cta = () => b('cta', { eyebrow: 'Why wait?', heading: 'Get in touch today', text: 'Send us a photo of your furniture and we’ll give you a price guide.', buttonLabel: 'Get in touch', buttonUrl: '/contact', style: 'band', sectionBg: 'primary' })
const banner = (eyebrow: string, heading: string, text = '') => b('hero', { layout: 'banner', eyebrow, heading, text, buttonLabel: '', buttonUrl: '', imageUrl: '' })

const pages: { title: string, path: string, seo: string, blocks: unknown[] }[] = [
    {
        title: 'Home', path: '/',
        seo: 'Family-run upholsterer in Warrington with over 40 years’ experience. Sofas, chairs, booth seating, repairs and foam cut to size.',
        blocks: [
            b('hero', {
                layout: 'split', eyebrow: 'Connelly Upholstery, Warrington', heading: 'Your favourite local upholstery expert',
                text: 'Whatever your domestic or business upholstery project, large or small, we can offer a solution. With many fabrics and trimmings to choose from, we can suit your style and taste.',
                buttonLabel: 'Get in touch', buttonUrl: '/contact', button2Label: 'See our work', button2Url: '/work',
                imageUrl: img('floral-chairr.jpg').url, imageAlt: img('floral-chairr.jpg').alt
            }),
            b('imageText', {
                imageSide: 'left', imageStyle: 'card', eyebrow: 'Who we are', heading: 'A little about us',
                body: 'Connelly Upholstery is a family-run business. The owner, Michael, has over 40 years’ experience in upholstery, time served in both domestic and business work, including furniture repairs and interiors.\n\nHe’s worked in several upholstery businesses and some large sofa chain stores, gaining a raft of experience along the way.',
                buttonLabel: 'Learn more', buttonUrl: '/about', imageUrl: img('building.jpg').url, imageAlt: img('building.jpg').alt
            }),
            b('stats', { eyebrow: '', heading: '', items: [{ value: '500+', label: 'Customers' }, { value: '1,500', label: 'Cushions stuffed' }, { value: '40+', label: 'Years’ experience' }, { value: '1,000+', label: 'Games of pool played' }], sectionBg: 'soft' }),
            b('portfolio', { eyebrow: 'Recent work', heading: 'A few of our favourite pieces', source: 'favourites', layout: 'square', columns: '3', count: '6', buttonLabel: 'See all our work', buttonUrl: '/work' }),
            b('reviews', {
                eyebrow: 'Still unsure?', heading: 'See what our customers have to say', layout: 'grid',
                items: [
                    { quote: 'Much loved cuddle chair, not just covered but restyled to blend with a new sofa. Excellent customer service and extremely pleased with the job done.', name: 'Jenny', role: '', photo: '' },
                    { quote: 'Excellent and efficient service from Mike and his team. Would highly recommend.', name: 'Dom', role: '', photo: '' }
                ]
            }),
            cta()
        ]
    },
    {
        title: 'Services', path: '/services',
        seo: 'Domestic and business upholstery, furniture repairs and foam interiors cut to size, from Connelly Upholstery in Warrington.',
        blocks: [
            banner('What we can do', 'Our services'),
            b('featureRows', {
                frame: 'photo', firstSide: 'left',
                items: [
                    { label: 'Domestic', title: 'Furniture for your home', text: 'Refresh your furniture with custom upholstery for sofas, chairs and more. We bring new life to your home with high-quality fabrics and expert craftsmanship.', ticks: 'Sofas and armchairs\nDining chairs and footstools\nYour own fabric, or choose from ours', imageUrl: img('colourful-floral.jpg').url, imageAlt: img('colourful-floral.jpg').alt, buttonLabel: '', buttonUrl: '' },
                    { label: 'Business', title: 'Seating for your business', text: 'Make your workspace inviting with durable, stylish upholstery. We work with offices, restaurants, bars and other commercial spaces.', ticks: 'Booth and banquette seating\nRestaurant and bar chairs\nOffice and reception furniture', imageUrl: img('benches-business.jpg').url, imageAlt: img('benches-business.jpg').alt, buttonLabel: '', buttonUrl: '' }
                ]
            }),
            b('services', {
                eyebrow: 'Other services', heading: 'Repairs and foam', intro: '', columns: '2', sectionBg: 'soft',
                items: [
                    { title: 'Repair', text: 'From worn seams to broken springs, we restore your furniture to its best. Our team handles all kinds of repairs quickly and reliably.', icon: '' },
                    { title: 'Foam interiors', text: 'Upgrade your comfort with foam cushions and padding cut and fitted to any size or shape, for seats, backs and more.', icon: '' }
                ]
            }),
            cta()
        ]
    },
    {
        title: 'Our process', path: '/process',
        seo: 'How an upholstery job works with Connelly Upholstery, from your first photo to your furniture coming home.',
        blocks: [
            banner('How we do it', 'Our process', 'From your first message to your furniture coming home. We’re happy to work with your own fabric too.'),
            b('steps', {
                eyebrow: '', heading: '', intro: '',
                items: [
                    { title: 'Send us a photo', text: 'Get in touch by social media, email or phone with a picture of your project, a short description and where you are. We’ll give you an estimate for labour, sundries and how much fabric you’ll need.' },
                    { title: 'Choose your fabric', text: 'Come along to a no-obligation fabric appointment at our shop, where we talk through your project and any extras like scatter cushions or interiors.' },
                    { title: 'Your quotation', text: 'Once you’ve chosen your fabric, we email you a written quotation to look over.' },
                    { title: 'Book your date', text: 'A deposit secures the next work date and lets us order your fabric. When it arrives we confirm the date and arrange collection, drop-off or a home visit.' },
                    { title: 'We get to work', text: 'We only take your furniture when we’re ready to work on it, so it’s turned around in good time.' },
                    { title: 'Back home', text: 'When it’s finished we arrange its return or collection. The balance is paid then, and we email your paperwork and a care sheet.' }
                ]
            }),
            b('imageText', {
                imageSide: 'right', imageStyle: 'card', eyebrow: 'Visit us', heading: 'Pick your fabric in our showroom',
                body: 'Our shop front has hundreds of fabrics and trimmings to look through, and we’ll help you choose the right one for how the piece is used.',
                buttonLabel: 'Book a fabric appointment', buttonUrl: '/contact', imageUrl: img('office_space_2.jpg').url, imageAlt: img('office_space_2.jpg').alt, sectionBg: 'soft'
            }),
            cta()
        ]
    },
    {
        title: 'Recent work', path: '/work',
        seo: 'Sofas, chairs, footstools and booth seating re-covered and restyled by Connelly Upholstery in Warrington.',
        blocks: [
            banner('Still unsure?', 'Our latest work', 'Domestic and business pieces from our workshop. Tap a photo to see it bigger.'),
            b('portfolio', { eyebrow: '', heading: '', source: 'all', layout: 'masonry', columns: '3', captions: 'no', count: '' }),
            cta()
        ]
    },
    {
        title: 'About', path: '/about',
        seo: 'Connelly Upholstery is a family-run upholsterer in Warrington, led by Michael with over 40 years in the trade.',
        blocks: [
            banner('Who we are and why we do it', 'A little about us'),
            b('imageText', {
                imageSide: 'right', imageStyle: 'card', eyebrow: 'Michael', heading: 'Over 40 years in upholstery',
                body: 'Connelly Upholstery is a family-run business. The owner, Michael, has over 40 years’ experience in upholstery, time served in both domestic and business work, including furniture repairs and interiors.\n\nMichael has worked in several upholstery businesses and some large sofa chain stores, gaining a raft of experience along the way. There isn’t much Michael doesn’t know about upholstery.',
                buttonLabel: '', buttonUrl: '', imageUrl: img('building.jpg').url, imageAlt: img('building.jpg').alt
            }),
            b('imageText', {
                imageSide: 'left', imageStyle: 'card', eyebrow: 'The team', heading: 'A family business',
                body: 'The finance and operational side of the business is run by Antonia. An accountant by trade, Antonia’s business experience alongside Michael’s upholstery expertise has helped the business grow over the last few years.\n\nMore recently, Michael’s youngest son has joined the team, and he’s full of enthusiasm as he learns the trade.',
                buttonLabel: 'See our work', buttonUrl: '/work', imageUrl: img('collage-pics.jpg').url, imageAlt: img('collage-pics.jpg').alt, sectionBg: 'soft'
            }),
            cta()
        ]
    },
    {
        title: 'Get in touch', path: '/contact',
        seo: 'Get a price guide from Connelly Upholstery in Warrington. Send us photos of your furniture.',
        blocks: [
            banner('Ready to talk?', 'Get in touch', 'Please include photos where you can. They help us give you a price guide.'),
            b('form', { eyebrow: '', heading: 'Send us a message', intro: '', formId }),
            b('contact', { eyebrow: '', heading: 'Where to find us', email: '', phone: '', address: '', hours: '', map: 'show', sectionBg: 'soft' })
        ]
    }
]

// ── Menus ──
const item = (label: string, url: string, button = false) => ({ id: id(), label, url, depth: 0, ...(button ? { button: true } : {}) })
const header = [item('About', '/about'), item('Our process', '/process'), item('Services', '/services'), item('Recent work', '/work'), item('Get in touch', '/contact', true)]
const footer = [item('About', '/about'), item('Our process', '/process'), item('Services', '/services'), item('Recent work', '/work'), item('Contact', '/contact')]

// ── Write it all ──
const writes = [
    sql`insert into sites (id, name, slug, billing_user_id, theme, business, hidden_sections) values (${siteId}, 'Connelly Upholstery', ${SLUG}, ${admin.id}, ${JSON.stringify(theme)}, ${JSON.stringify(business)}, ${['blog', 'projects', 'food']})`,
    sql`insert into site_members (site_id, user_id, role) values (${siteId}, ${admin.id}, 'owner')`,
    sql`insert into forms (id, site_id, name, fields, submit_label, success_message) values (${formId}, ${siteId}, ${form.name}, ${JSON.stringify(form.fields)}, ${form.submitLabel}, ${form.successMessage})`,
    ...mediaRows.map((m: any) => sql`insert into media (id, site_id, key, filename, content_type, size, width, height, alt, favourite, categories, uploaded_by) values (${m.id}, ${siteId}, ${m.key}, ${m.filename}, ${m.type}, ${m.size}, ${m.width}, ${m.height}, ${m.alt}, ${m.favourite}, ${m.categories}, ${admin.id})`),
    ...pages.map((p, i) => {
        const blocks = JSON.stringify(cleanBlocks(p.blocks))
        return sql`insert into pages (site_id, title, path, position, status, blocks, published_blocks, published_at, seo_description, updated_by) values (${siteId}, ${p.title}, ${p.path}, ${i}, 'published', ${blocks}, ${blocks}, now(), ${p.seo}, ${admin.id})`
    }),
    sql`insert into menus (site_id, slot, items) values (${siteId}, 'header', ${JSON.stringify(header)}), (${siteId}, 'footer', ${JSON.stringify(footer)}), (${siteId}, 'legal', '[]')`,
    // The old site linked to a gallery page that didn't exist
    sql`insert into redirects (site_id, from_path, to_url) values (${siteId}, '/gallery', '/work')`
]
await sql.transaction(writes)
console.log(`Built Connelly Upholstery (${prod ? 'live' : 'dev'}): site ${siteId}, ${pages.length} pages, ${PHOTOS.length} photos`)
