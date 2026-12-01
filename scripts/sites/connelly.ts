// Builds Connelly Upholstery's site, moved from their old Nuxt + Storyblok site, as close to it as Slate allows.
// Photos come from a folder of web-sized copies (see PHOTOS below).
//
//   node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/sites/connelly.ts <photo folder> [--prod]
//       Makes the site (owned by the platform admin). Refuses if it already exists.
//   ... connelly.ts <photo folder> --update [--prod]
//       Rewrites an existing site's look, details, pages, menus and form in place: same owner, same photos
//       (any missing photo is added). Pages are replaced, so only use it before the client starts editing.
//   ... connelly.ts <photo folder> --replace
//       Dev only: deletes the site and builds it again.
//
// Hand it to its own account afterwards with scripts/sites/give-site.ts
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
const update = process.argv.includes('--update')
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
    { file: 'favicon.png', alt: 'Connelly Upholstery icon' },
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
if (existing.length && !replace && !update) throw new Error(`${SLUG} already exists. Use --update to rewrite it in place (or --replace on dev).`)
if (!existing.length && update) throw new Error(`${SLUG} doesn't exist yet. Run without --update first.`)
if (existing.length && replace) {
    await sql`delete from sites where slug = ${SLUG}`
    console.log('Deleted the old copy')
}
const [admin] = await sql`select id from "user" where is_platform_admin order by created_at limit 1`
if (!admin) throw new Error('No platform admin found')
const siteId: string = update ? existing[0]!.id : id()

// ── Media: stored files and library rows (an update keeps what's there, matched by file name) ──
const have = update ? await sql`select filename, key, alt from media where site_id = ${siteId}` : []
const media: Record<string, { url: string, alt: string }> = {}
const mediaRows: unknown[] = []
for (const p of PHOTOS) {
    const found = have.find(h => h.filename === p.file)
    if (found) {
        media[p.file] = { url: `/media/${found.key}`, alt: found.alt ?? p.alt }
        continue
    }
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
console.log(` ${mediaRows.length} new photos stored`)
const img = (file: string) => media[file]!

// ── Look: navy, dark green and near-black on cream; Playfair Display headings at regular weight; square corners;
//    the header sits over each page's first section, and the footer has three columns ──
const theme = cleanTheme({
    primary: '#273664', dark: '#252323', background: '#FEFCFB', soft: '#EFEFEF', text: '#252323', accent: '#3B4944',
    headingFont: 'Playfair Display', bodyFont: 'Inter', corners: 'square', headingWeight: 'regular', labelStyle: 'plain', titleSize: 'medium',
    logo: img('white-logo.png').url, logoOnDark: img('white-logo.png').url, logoHeight: 46,
    headerMode: 'overlay', headerOverlayText: 'light', headerColour: 'dark', headerSticky: false,
    footerColour: 'dark', footerStyle: 'details'
})
for (const key of ['headingFont', 'bodyFont'] as const) {
    const f = findGoogleFont(theme[key])
    if (f) Object.assign(theme, { [`${key}Css`]: fontCss(f), [`${key}Kind`]: f.kind })
}
const open = (o: string, c: string) => ({ open: o, close: c })
const business = cleanBusinessDetails({
    email: 'enquiries@connellyupholstery.co.uk',
    address: 'Unit 5, Bewsey Business Centre\nBewsey Rd\nWarrington\nWA5 0JU',
    hours: { mon: open('09:30', '16:00'), tue: open('09:30', '16:00'), wed: open('09:30', '16:00'), thu: open('09:30', '16:00'), fri: open('09:30', '15:00'), sat: { closed: true }, sun: { closed: true } },
    hoursNote: 'Workshop hours may vary. For more information, please get in touch.'
})

// ── The contact form, with photo uploads ──
const form = cleanFormInput({
    name: 'Get in touch',
    fields: [
        { label: 'Your name', kind: 'text', required: true },
        { label: 'Email address', kind: 'email', required: true },
        { label: 'Contact number', kind: 'phone', required: false },
        { label: 'Where are you located?', kind: 'text', required: false },
        { label: 'Message', kind: 'textarea', required: true },
        { label: 'Attach photos', kind: 'files', required: false }
    ],
    submitLabel: 'Send',
    successMessage: 'Thanks, we’ve got your message. We’ll be in touch soon with a price guide.'
})
const [existingForm] = update ? await sql`select id from forms where site_id = ${siteId} order by created_at limit 1` : []
const formId: string = existingForm?.id ?? id()

// ── Pages ──
const b = (type: string, props: Record<string, unknown> = {}) => ({ id: id(), type, props: { ...newBlock(type).props, ...props } })
const cta = () => b('cta', { style: 'row', eyebrow: 'Why wait?', heading: 'Get in touch today', text: '', buttonLabel: 'Get in touch', buttonUrl: '/contact', sectionBg: 'accent', sectionSpace: 'compact' })
const banner = (eyebrow: string, heading: string) => b('hero', { layout: 'banner', eyebrow, heading, text: '', buttonLabel: '', buttonUrl: '', imageUrl: '', shape: 'point', sectionSpace: 'compact' })

const pages: { title: string, path: string, seo: string, blocks: unknown[] }[] = [
    {
        title: 'Home', path: '/',
        seo: 'Family-run upholsterer in Warrington with over 40 years’ experience. Domestic and business upholstery, repairs and foam interiors.',
        blocks: [
            b('hero', {
                layout: 'photo', eyebrow: 'Connelly Upholstery', heading: 'Your favourite local Upholstery expert', text: '',
                buttonLabel: 'Get in touch', buttonUrl: '/contact', button2Label: '', button2Url: '',
                imageUrl: img('floral-chairr.jpg').url, imageAlt: img('floral-chairr.jpg').alt, shade: 'dark', overlay: 'black', overlayStyle: 'even', height: 'screen', shape: 'point'
            }),
            b('text', { align: 'centre', size: 'large', eyebrow: '', heading: '', body: 'Whatever your Domestic or Business Upholstery projects, large or small, we can offer a solution. With many fabrics and trimmings to choose from, we can cater your unique style and taste.' }),
            b('imageText', {
                imageSide: 'left', imageStyle: 'plain', buttonStyle: 'link', eyebrow: 'Who we are', heading: 'A little about us',
                body: 'Connelly Upholstery is a family run business. The owner Michael has over 40 years experience in Upholstery. Time served in both Domestic and Business Upholstery including furniture repairs and Interiors, Michael has worked in several Upholstery businesses and also some large sofa chain stores gaining a raft of experience along the way.',
                buttonLabel: 'Learn more', buttonUrl: '/about', imageUrl: img('building.jpg').url, imageAlt: img('building.jpg').alt, sectionBg: 'soft'
            }),
            b('stats', { eyebrow: '', heading: '', align: 'centre', size: 'small', items: [{ value: '500+', label: 'Customers' }, { value: '1500', label: 'Cushions stuffed' }, { value: '40+', label: 'Years experience' }, { value: '1000+', label: 'Games of pool played' }], sectionBg: 'primary', sectionSpace: 'compact' }),
            b('reviews', {
                eyebrow: 'Still unsure', heading: 'See what our customers have to say', layout: 'slider',
                items: [
                    { quote: 'Much loved cuddle chair, not just covered but restyled to blend with a new sofas 🥰 Excellent customer service & extremely pleased with the job done', name: 'Jenny', role: '', photo: '' },
                    { quote: 'Excellent and efficient service from Mike and his team. Would highly recommend', name: 'Dom', role: '', photo: '' }
                ]
            }),
            cta()
        ]
    },
    {
        title: 'About', path: '/about',
        seo: 'Connelly Upholstery is a family run upholsterer in Warrington, led by Michael with over 40 years in the trade.',
        blocks: [
            banner('Who we are & why we do it', 'A little about us'),
            b('imageText', {
                imageSide: 'left', imageStyle: 'plain', eyebrow: '', heading: '',
                body: 'Connelly Upholstery is a family run business. The owner Michael has over 40 years experience in Upholstery. Time served in both Domestic and Business Upholstery including furniture repairs and Interiors, Michael has worked in several Upholstery businesses and also some large sofa chain stores gaining a raft of experience along the way. There isn’t much Michael doesn’t know about Upholstery!',
                buttonLabel: '', buttonUrl: '', imageUrl: img('building.jpg').url, imageAlt: img('building.jpg').alt
            }),
            b('text', { align: 'centre', size: 'normal', eyebrow: '', heading: '', body: 'The Finance and Operational side of the business is managed by Antonia. An Accountant by trade, Antonia’s business experience alongside Michael’s Upholstery expertise has enabled the business to grow over the last few years.\n\nMore recently Michael’s youngest son has joined the team. He is oozing enthusiasm as he learns the trade.', sectionBg: 'soft' }),
            b('gallery', {
                eyebrow: '', heading: '', columns: '3', shape: 'square',
                items: ['office_space_2.jpg', 'business_booths.jpg', 'collage-pics.jpg'].map(f => ({ url: img(f).url, alt: img(f).alt, caption: '' }))
            }),
            cta()
        ]
    },
    {
        title: 'Our process', path: '/process',
        seo: 'How an upholstery job works with Connelly Upholstery, from your first photo to your furniture coming home.',
        blocks: [
            banner('How we do it', 'Our process'),
            b('text', { align: 'centre', size: 'normal', eyebrow: '', heading: '', body: 'Following initial enquiry via social media, email or phone we request a picture of your project, brief description of requirement and location. With this information we can advise an estimate for labour/sundries and fabric meterage required (if applicable).\n\nWe then invite you along to a non obligation fabric appointment in our shop front where we discuss your project and any other sundries you may require (scatters/interiors) etc.\n\nFollowing your fabric choice we will prepare a written quotation and email this to you for review.' }),
            b('imageText', {
                imageSide: 'left', imageStyle: 'plain', eyebrow: '', heading: '',
                body: 'We then take a deposit and this will secure the next work date available and enable us to progress your fabric order.\n\nOn receipt of the fabric we will confirm the work date with you and coordinate furniture collection/drop off/in house visit as applicable.\n\nWe only take your furniture when we are ready to work on it and can turn around in a suitable timeframe.\n\nOn completion of the work the return/collection of your furniture is arranged and the remaining balance is payable/paperwork and generic care sheet emailed to you.\n\nWe are happy to complete projects in clients own fabric also.',
                buttonLabel: '', buttonUrl: '', imageUrl: img('business_chairs.jpg').url, imageAlt: img('business_chairs.jpg').alt, sectionBg: 'soft'
            }),
            cta()
        ]
    },
    {
        title: 'Services', path: '/services',
        seo: 'Domestic and business upholstery, furniture repairs and foam interiors from Connelly Upholstery in Warrington.',
        blocks: [
            banner('What we can do', 'Our services'),
            b('imageText', {
                imageSide: 'left', imageStyle: 'plain', eyebrow: 'Upholstery options', heading: '',
                body: '## Domestic\nRefresh your furniture with custom upholstery for sofas, chairs, and more. We bring new life to your home with high-quality fabrics and expert craftsmanship.\n\n## Business\nEnhance your workspace with durable, stylish upholstery solutions. We work with offices, restaurants, and commercial spaces to create inviting and functional interiors.',
                buttonLabel: '', buttonUrl: '', imageUrl: img('buckle-footstool.jpg').url, imageAlt: img('buckle-footstool.jpg').alt
            }),
            b('imageText', {
                imageSide: 'right', imageStyle: 'plain', textAlign: 'right', eyebrow: 'Other services', heading: '',
                body: '## Repair\nFrom worn seams to broken springs, we restore your furniture to its best condition. Our skilled team handles all types of repairs quickly and reliably.\n\n## Foam Interiors\nUpgrade your comfort with tailored foam cushions and padding. We cut and fit foam to any size or shape for seats, backs, and more.',
                buttonLabel: '', buttonUrl: '', imageUrl: img('benches-business.jpg').url, imageAlt: img('benches-business.jpg').alt, sectionBg: 'soft'
            }),
            cta()
        ]
    },
    {
        title: 'Recent work', path: '/work',
        seo: 'Sofas, chairs, footstools and booth seating re-covered and restyled by Connelly Upholstery in Warrington.',
        blocks: [
            banner('Still unsure?', 'Latest work'),
            b('portfolio', { eyebrow: '', heading: '', source: 'all', layout: 'square', columns: '3', gap: 'tight', width: 'narrow', filters: 'hide', captions: 'no', count: '' }),
            cta()
        ]
    },
    {
        title: 'Get in touch', path: '/contact',
        seo: 'Get a price guide from Connelly Upholstery in Warrington. Send us photos of your furniture.',
        blocks: [
            banner('Ready to talk?', 'Get in touch'),
            b('hoursMap', { eyebrow: '', heading: 'Opening hours', map: 'embed', sectionSpace: 'compact' }),
            b('form', { eyebrow: '', heading: 'Get in touch', intro: 'Please include photos where possible, these help us share a price guide.', formId, layout: 'two', labels: 'small', sectionSpace: 'compact' })
        ]
    }
]

// ── Menus: the header lists every page; the footer's "Useful links" ──
const item = (label: string, url: string) => ({ id: id(), label, url, depth: 0 })
const header = [item('Home', '/'), item('About', '/about'), item('Our process', '/process'), item('Services', '/services'), item('Recent work', '/work'), item('Get in touch', '/contact')]
const footer = [item('About', '/about'), item('Our process', '/process'), item('Gallery', '/work'), item('Contact', '/contact')]

// ── Write it all ──
const pageRows = pages.map((p, i) => {
    const blocks = JSON.stringify(cleanBlocks(p.blocks))
    return sql`insert into pages (site_id, title, path, position, status, blocks, published_blocks, published_at, seo_description, updated_by) values (${siteId}, ${p.title}, ${p.path}, ${i}, 'published', ${blocks}, ${blocks}, now(), ${p.seo}, ${admin.id})`
})
const mediaInserts = mediaRows.map((m: any) => sql`insert into media (id, site_id, key, filename, content_type, size, width, height, alt, favourite, categories, uploaded_by) values (${m.id}, ${siteId}, ${m.key}, ${m.filename}, ${m.type}, ${m.size}, ${m.width}, ${m.height}, ${m.alt}, ${m.favourite}, ${m.categories}, ${admin.id})`)
const menuUpsert = sql`insert into menus (site_id, slot, items) values (${siteId}, 'header', ${JSON.stringify(header)}), (${siteId}, 'footer', ${JSON.stringify(footer)}), (${siteId}, 'legal', '[]') on conflict (site_id, slot) do update set items = excluded.items, updated_at = now()`
const redirect = sql`insert into redirects (site_id, from_path, to_url) values (${siteId}, '/gallery', '/work') on conflict do nothing`

if (update) {
    await sql.transaction([
        sql`update sites set theme = ${JSON.stringify(theme)}, business = ${JSON.stringify(business)}, hidden_sections = ${['blog', 'projects', 'food']}, updated_at = now() where id = ${siteId}`,
        existingForm
            ? sql`update forms set name = ${form.name}, fields = ${JSON.stringify(form.fields)}, submit_label = ${form.submitLabel}, success_message = ${form.successMessage}, updated_at = now() where id = ${formId}`
            : sql`insert into forms (id, site_id, name, fields, submit_label, success_message) values (${formId}, ${siteId}, ${form.name}, ${JSON.stringify(form.fields)}, ${form.submitLabel}, ${form.successMessage})`,
        ...mediaInserts,
        sql`delete from pages where site_id = ${siteId} and kind = 'page'`,
        ...pageRows,
        menuUpsert,
        redirect
    ])
} else {
    await sql.transaction([
        sql`insert into sites (id, name, slug, billing_user_id, theme, business, hidden_sections) values (${siteId}, 'Connelly Upholstery', ${SLUG}, ${admin.id}, ${JSON.stringify(theme)}, ${JSON.stringify(business)}, ${['blog', 'projects', 'food']})`,
        sql`insert into site_members (site_id, user_id, role) values (${siteId}, ${admin.id}, 'owner')`,
        sql`insert into forms (id, site_id, name, fields, submit_label, success_message) values (${formId}, ${siteId}, ${form.name}, ${JSON.stringify(form.fields)}, ${form.submitLabel}, ${form.successMessage})`,
        ...mediaInserts,
        ...pageRows,
        menuUpsert,
        redirect
    ])
}
console.log(`${update ? 'Updated' : 'Built'} Connelly Upholstery (${prod ? 'live' : 'dev'}): site ${siteId}, ${pages.length} pages`)
