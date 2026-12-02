// Builds For Beauty’s Sake (Newton-le-Willows salon), moved from their old Nuxt + Storyblok site, as close to it as
// Slate allows. Photos come from a folder of web-sized copies of the old site's images (see PHOTOS below).
//
//   node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/sites/forbeautyssake.ts <photo folder> [--prod]
//       Makes the site (owned by the platform admin). Refuses if it already exists.
//   ... forbeautyssake.ts <photo folder> --update [--prod]
//       Rewrites an existing site's look, details, pages, menus and form in place: same owner, same photos
//       (any missing photo is added). Pages are replaced, so only use it before the client starts editing.
//   ... forbeautyssake.ts <photo folder> --replace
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
import { cleanIntegrationValue } from '../../shared/utils/integrations'
import { cleanSocials, cleanTheme } from '../../shared/utils/siteTheme'
import { APP_STORES, SOCIAL_NETWORKS } from '../../shared/types'

// Shared code expects Nuxt's auto-imports
Object.assign(globalThis, { safeUrl, GOOGLE_FONTS_RAW, SOCIAL_NETWORKS, APP_STORES })

const prod = process.argv.includes('--prod')
const replace = process.argv.includes('--replace')
const update = process.argv.includes('--update')
const folder = process.argv.slice(2).find(a => !a.startsWith('--'))
if (!folder) throw new Error('Give the folder of web-sized photos')
if (prod && replace) throw new Error('--replace is for the dev database only')
const url = prod ? process.env.PROD_DATABASE_URL_UNPOOLED : process.env.NUXT_DATABASE_URL
if (!url) throw new Error(prod ? 'PROD_DATABASE_URL_UNPOOLED is not set' : 'NUXT_DATABASE_URL is not set')
const sql = neon(url)
const SLUG = 'for-beautys-sake'
const NAME = 'For Beauty’s Sake'
const id = () => crypto.randomUUID()

// ── Photos: file and description ──
const PHOTOS: { file: string, alt: string }[] = [
    { file: 'fbs-logo.png', alt: 'For Beauty’s Sake' },
    { file: 'favicon.png', alt: 'For Beauty’s Sake icon' },
    { file: 'whatsapp-image-2024-07-01-at-11-25-26.jpg', alt: 'A close-up of freshly shaped, tinted brows and lashes' },
    { file: 'fbs-business.jpg', alt: 'The salon, with white treatment chairs, a marble table and shelves' },
    { file: 'img_9407.jpg', alt: 'Amy, who runs For Beauty’s Sake' },
    { file: 'photo-2024-10-09-22-09-11.jpg', alt: 'Charlotte, who does nails, waxing, lashes and brows' },
    { file: 'photo-2024-10-09-22-05-47.jpg', alt: 'Long almond nails with a nude base and orange tips' },
    { file: 'charlotte-nails.jpg', alt: 'Natural nails growing longer with builder gel: before, at the third and at the fifth appointment' },
    { file: 'img_1764.jpg', alt: 'A gloved hand giving an injection under the chin' },
    { file: 'img_1765.jpg', alt: 'Skincare bottles beside a woman touching her glowing skin' },
    { file: 'img_1767.jpg', alt: 'Lifted, tinted lashes and shaped brows, from below' },
    { file: 'img_1768.jpg', alt: 'Brows being mapped out before a semi-permanent treatment' },
    { file: 'whatsapp-image-2024-07-01-at-11-28-23.jpg', alt: 'A client relaxing with clear, glowing skin after a facial' },
    { file: 'whatsapp-image-2024-07-01-at-11-27-56-1.jpg', alt: 'Under the chin before and after fat-dissolving injections' },
    { file: 'whatsapp-image-2024-07-01-at-11-27-56.jpg', alt: 'A stomach before and after fat-dissolving injections' },
    { file: 'whatsapp-image-2024-07-01-at-11-26-58-1.jpg', alt: 'Brows before and after brow lamination' },
    { file: 'whatsapp-image-2024-07-01-at-11-25-30-1.jpg', alt: 'Brows before and after a wax and tint' },
    { file: 'whatsapp-image-2024-07-01-at-11-26-57.jpg', alt: 'Lashes before and after a lash lift and tint' },
    { file: 'whatsapp-image-2024-07-01-at-11-27-35.jpg', alt: 'Full, natural-looking semi-permanent brows' },
    { file: 'whatsapp-image-2024-07-01-at-11-27-36-1.jpg', alt: 'Brows before and after semi-permanent make-up' },
    { file: 'semi-perm-freckles.jpg', alt: 'Semi-permanent freckles across the nose and cheeks' },
    { file: 'whatsapp-image-2024-07-01-at-11-27-34.jpg', alt: 'Soft powder brows, healed' },
    { file: 'whatsapp-image-2024-07-01-at-11-26-18.jpg', alt: 'Brows before and after semi-permanent powder brows' }
]

const existing = await sql`select id from sites where slug = ${SLUG} and deleted_at is null`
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
    mediaRows.push({ id: mediaId, key, filename: p.file, type: ext === 'png' ? 'image/png' : 'image/jpeg', size: data.length, width, height, alt: p.alt })
    media[p.file] = { url: `/media/${key}`, alt: p.alt }
    process.stdout.write('.')
}
console.log(` ${mediaRows.length} new photos stored`)
const img = (file: string) => media[file]!

// ── Look: near-black on cream, a soft taupe for bands and buttons, coral as the accent (from the logo);
//    Playfair Display headings at regular weight; square corners; a cream header and a dark three-column footer ──
const theme = cleanTheme({
    primary: '#DDCEC9', dark: '#252323', background: '#FEFCFB', soft: '#F6F0EE', text: '#252323', accent: '#F79D84',
    headingFont: 'Playfair Display', bodyFont: 'Inter', corners: 'square', headingWeight: 'regular', labelStyle: 'plain', titleSize: 'medium',
    logo: img('fbs-logo.png').url, logoHeight: 56, favicon: img('favicon.png').url,
    headerMode: 'normal', headerColour: 'page', headerSticky: true,
    footerColour: 'dark', footerStyle: 'details'
})
for (const key of ['headingFont', 'bodyFont'] as const) {
    const f = findGoogleFont(theme[key])
    if (f) Object.assign(theme, { [`${key}Css`]: fontCss(f), [`${key}Kind`]: f.kind })
}
const open = (o: string, c: string) => ({ open: o, close: c })
// The email is the one already public on their old site
const business = cleanBusinessDetails({
    email: 'forbrowssake@gmail.com',
    address: '18a Water Street\nNewton-le-Willows\nWA12 0EF',
    hours: { mon: { closed: true }, tue: open('10:00', '18:00'), wed: open('12:00', '19:00'), thu: open('12:00', '19:00'), fri: open('10:00', '16:00'), sat: open('10:00', '15:00'), sun: { closed: true } }
})
const socials = cleanSocials({ facebook: 'https://facebook.com/profile.php?id=61552474105131', instagram: 'https://www.instagram.com/forbeautys_sake' })
const timely = cleanIntegrationValue('timely', 'https://bookings.gettimely.com/forbeautyssake/bb/book')
if (!timely) throw new Error('Timely link not accepted')
const integrations = { timely }

// ── The contact form ──
const form = cleanFormInput({
    name: 'Get in touch',
    fields: [
        { label: 'Your name', kind: 'text', required: true },
        { label: 'Email address', kind: 'email', required: true },
        { label: 'Phone number', kind: 'phone', required: false },
        { label: 'Which treatment are you interested in?', kind: 'text', required: false },
        { label: 'Message', kind: 'textarea', required: true }
    ],
    submitLabel: 'Send',
    successMessage: 'Thanks, we’ve got your message. We’ll be in touch soon.'
})
const [existingForm] = update ? await sql`select id from forms where site_id = ${siteId} order by created_at limit 1` : []
const formId: string = existingForm?.id ?? id()

// ── Pages ──
const b = (type: string, props: Record<string, unknown> = {}) => ({ id: id(), type, props: { ...newBlock(type).props, ...props } })
const book = () => b('cta', { style: 'plain', eyebrow: '', heading: 'What are you waiting for?', text: '', buttonLabel: 'Book here', buttonUrl: '/booking', sectionBg: 'primary', sectionSpace: 'compact' })
const banner = (eyebrow: string, heading: string, text = '') => b('hero', { layout: 'banner', eyebrow, heading, text, buttonLabel: '', buttonUrl: '', imageUrl: '', shape: 'point', sectionSpace: 'compact' })
const pics = (files: string[], columns = '4') => b('gallery', { eyebrow: '', heading: '', columns, shape: 'square', items: files.map(f => ({ url: img(f).url, alt: img(f).alt, caption: '' })) })

const pages: { title: string, path: string, seo: string, blocks: unknown[] }[] = [
    {
        title: 'Home', path: '/',
        seo: 'Beauty salon in Newton-le-Willows: facials and skincare, injectables, lashes and brows, semi-permanent make-up and nails.',
        blocks: [
            b('hero', {
                layout: 'photo', eyebrow: NAME, heading: 'Beauty isn’t just vanity, it’s self care.', text: '',
                buttonLabel: 'Book today', buttonUrl: '/booking', button2Label: '', button2Url: '',
                imageUrl: img('whatsapp-image-2024-07-01-at-11-25-26.jpg').url, imageAlt: img('whatsapp-image-2024-07-01-at-11-25-26.jpg').alt,
                shade: 'medium', overlay: 'black', overlayStyle: 'even', height: 'tall', shape: ''
            }),
            b('text', { align: 'centre', size: 'large', eyebrow: '', heading: 'Treatments available include', body: '', sectionAnchor: 'treatments', sectionSpace: 'compact' }),
            b('featureRows', {
                frame: 'plain', firstSide: 'left',
                items: [
                    { label: 'Facials and skincare', title: 'Skin treats', text: 'From tailored facials to clinical treatments such as chemical peels and micro needling.', ticks: '', imageUrl: img('img_1765.jpg').url, imageAlt: img('img_1765.jpg').alt, buttonLabel: 'Read more', buttonUrl: '/skin-treats' },
                    { label: 'Working from the inside, out', title: 'Injectables', text: 'Fat-dissolving and vitamin injections.', ticks: '', imageUrl: img('img_1764.jpg').url, imageAlt: img('img_1764.jpg').alt, buttonLabel: 'Read more', buttonUrl: '/injectables' },
                    { label: 'Enhance your natural beauty', title: 'Lashes & brows', text: 'Lash lifts, brow lamination, tinting and facial waxing.', ticks: '', imageUrl: img('img_1767.jpg').url, imageAlt: img('img_1767.jpg').alt, buttonLabel: 'Read more', buttonUrl: '/lash-brow-treatments' },
                    { label: 'For your brows', title: 'Semi permanent makeup', text: 'Brows tailored to your face, plus freckle and areola tattooing.', ticks: '', imageUrl: img('img_1768.jpg').url, imageAlt: img('img_1768.jpg').alt, buttonLabel: 'Read more', buttonUrl: '/semi-perm-makeup' }
                ]
            }),
            b('stats', { eyebrow: '', heading: '', align: 'centre', size: 'small', items: [{ value: '480', label: 'Customers' }, { value: '1500', label: 'Eyebrows perfected' }, { value: '2000+', label: 'Treatments performed' }, { value: '8+', label: 'Years experience' }], sectionBg: 'primary', sectionSpace: 'compact' }),
            b('reviews', {
                eyebrow: 'See what our clients have to say', heading: '', layout: 'slider',
                items: [
                    { quote: 'I get my brows, lashes and nails done here and I can’t recommend Amy and Charlotte highly enough! Gorgeous salon setting, always made to feel welcome and comfortable, and always leave with amazing results!', name: 'Rebecca Grice', role: '', photo: '' },
                    { quote: 'The queen of all things brows beauty and skin care. Amy is amazing at what she does showing such amazing passion and care with your treatment making sure you walk away happy with it!', name: 'Zoe Boardman', role: '', photo: '' },
                    { quote: 'Literal Brow God!!! I’m absolutely obsessed with my ombre/powder brows, (they still look amazing over a year later!), and my wax + tints are always perfection!! <3', name: 'Georgia Bowker', role: '', photo: '' },
                    { quote: 'I’ve used Amy for a few years now, I wouldn’t trust anyone else with my brows! Recently started having lash lifts and facials too my skins never felt better. Coven itself is a very welcoming place!', name: 'Rachel Etherington', role: '', photo: '' }
                ]
            }),
            b('cta', { style: 'plain', eyebrow: '', heading: 'Ready for your next treatment?', text: 'Click the book button!', buttonLabel: 'Book here', buttonUrl: '/booking', sectionBg: 'primary' })
        ]
    },
    {
        title: 'About', path: '/about',
        seo: 'Meet Amy and Charlotte at For Beauty’s Sake in Newton-le-Willows: over 8 years in beauty, specialising in skincare and brows.',
        blocks: [
            banner(NAME, 'Get to know us'),
            b('imageText', {
                imageSide: 'left', imageStyle: 'plain', eyebrow: '', heading: 'Who are we?',
                body: 'Amy isn’t your average beauty professional. While she brings over 8 years of experience in the industry, her passion for beauty extends far beyond the latest trends.\n\nBefore dedicating herself to helping others feel confident and radiant, Amy received a first class degree in Advertising & Brand Management, and pursued a career in Marketing. However, the desire to create a positive impact through personalised care & creativity drew her to the world of beauty.\n\nSpecialising in skincare & brows, Amy offers tailored treatments based on customer needs.',
                buttonLabel: '', buttonUrl: '', imageUrl: img('img_9407.jpg').url, imageAlt: img('img_9407.jpg').alt
            }),
            b('imageText', {
                imageSide: 'right', imageStyle: 'plain', eyebrow: '', heading: '',
                body: 'Hi, my name is Charlotte and I have been working in the beauty industry for almost 3 and a half years now! I decided to take the leap and become self-employed in January 2023, setting up my business within For Beauty’s Sake.\n\nI am beauty obsessed and love giving all my clients a good pamper! The services I offer are:\n\n- BIAB/builder gel nails\n- Pedicures\n- Body waxing\n- Lash and brow treatments\n\nMy most popular treatment is BIAB nails (builder gel). I love helping clients grow their natural nails as well as creating beautiful sets of nails and doing cute and funky designs!',
                buttonStyle: 'link', buttonLabel: 'Beauty by Charlotte', buttonUrl: '/beauty-by-charlotte', imageUrl: img('photo-2024-10-09-22-09-11.jpg').url, imageAlt: img('photo-2024-10-09-22-09-11.jpg').alt, sectionBg: 'soft'
            }),
            b('imageText', {
                imageSide: 'left', imageStyle: 'plain', eyebrow: '', heading: 'Why we do it?',
                body: 'Amy is a highly trained, qualified, and insured professional who takes immense pride in ethical practices and meticulous attention to detail. Her approach is both conscientious and personable, ensuring you feel comfortable and heard throughout your entire experience.\n\nAmy has helped to build two large and successful salons, but this isn’t just Amy’s third salon; it’s a culmination of her passion and dedication to empowering clients through personalised beauty treatments.',
                buttonLabel: '', buttonUrl: '', imageUrl: img('fbs-business.jpg').url, imageAlt: img('fbs-business.jpg').alt
            }),
            book()
        ]
    },
    {
        title: 'Skin treats', path: '/skin-treats',
        seo: 'Tailored facials, chemical peels and micro needling at For Beauty’s Sake, Newton-le-Willows.',
        blocks: [
            b('hero', { layout: 'banner', eyebrow: 'Luxury meets science', heading: 'Facials & Skincare', text: '', buttonLabel: 'Book now', buttonUrl: '/booking', imageUrl: '', shape: 'point', sectionSpace: 'compact' }),
            b('imageText', {
                imageSide: 'left', imageStyle: 'plain', eyebrow: '', heading: '',
                body: 'From tailored facials, to clinical treatments such as chemical peels & micro needling. We have everything available to help with your skin concerns, or to help you start on your journey to healthier, brighter skin!',
                buttonLabel: '', buttonUrl: '', imageUrl: img('whatsapp-image-2024-07-01-at-11-28-23.jpg').url, imageAlt: img('whatsapp-image-2024-07-01-at-11-28-23.jpg').alt
            }),
            book()
        ]
    },
    {
        title: 'Injectables', path: '/injectables',
        seo: 'Fat-dissolving and vitamin injections at For Beauty’s Sake, Newton-le-Willows.',
        blocks: [
            banner('Working from the inside, out', 'Injectables'),
            b('text', {
                align: 'left', size: 'normal', eyebrow: '', heading: '',
                body: '**Fat-dissolving injections:** These injections use deoxycholic acid to break down fat cells, making them ideal for tackling stubborn areas like the chin, abdomen and under arms. Our bodies naturally produce this acid, by using fat-dissolving injections we are providing stubborn areas with a higher dose of it, and your results are permanent.\n\n**Vitamin injections:** Vitamin cocktails administered via injection can deliver a concentrated dose of nutrients to boost collagen production, brighten skin, and improve overall skin health. Vitamin injections can also help to improve overall health & wellbeing. Vitamin deficiencies can be the source of common issues such as fatigue, low mood & restlessness.'
            }),
            pics(['whatsapp-image-2024-07-01-at-11-27-56-1.jpg', 'whatsapp-image-2024-07-01-at-11-27-56.jpg'], '2'),
            book()
        ]
    },
    {
        title: 'Lashes & brows', path: '/lash-brow-treatments',
        seo: 'Lash lifts, brow lamination, lash and brow tinting and facial waxing at For Beauty’s Sake, Newton-le-Willows.',
        blocks: [
            banner('Enhance your natural beauty', 'Lashes, Brows & Facial Waxing'),
            b('imageText', {
                imageSide: 'left', imageStyle: 'plain', eyebrow: '', heading: '',
                body: 'Using some of the best professional products on the market, we offer:\n\n- Lash lifts\n- Brow lamination\n- Lash & brow tinting\n- Brow, lip, chin & cheek waxing\n\n**Brow lamination:** This innovative technique gently reshapes unruly brows by straightening and setting the hairs in a desired direction. The result? Fuller, more defined brows with a natural, lifted appearance. This treatment includes a wax & tint.\n\n**Lash lift:** A lash lift curls your natural lashes upwards, creating a wide-eyed, dramatic effect. The results can last for up to 8 weeks, minimising the need for daily mascara application! This treatment includes a lash tint to further define the lashes and give the appearance of mascara.',
                buttonLabel: '', buttonUrl: '', imageUrl: img('img_1767.jpg').url, imageAlt: img('img_1767.jpg').alt
            }),
            pics(['whatsapp-image-2024-07-01-at-11-26-58-1.jpg', 'whatsapp-image-2024-07-01-at-11-25-30-1.jpg', 'whatsapp-image-2024-07-01-at-11-26-57.jpg', 'whatsapp-image-2024-07-01-at-11-25-26.jpg']),
            book()
        ]
    },
    {
        title: 'Semi permanent makeup', path: '/semi-perm-makeup',
        seo: 'Semi-permanent brows, freckle and areola tattooing at For Beauty’s Sake, Newton-le-Willows.',
        blocks: [
            banner('Semi permanent enhancements for your brows', 'Semi-permanent Make Up'),
            b('imageText', {
                imageSide: 'left', imageStyle: 'plain', eyebrow: '', heading: 'Semi permanent brows can transform your entire face!',
                body: 'Whether your brows are sparse from over plucking, lacking shape & definition, or you would just prefer them to be fuller… we can help! No two sets of brows are the same, meaning your treatment is completely tailored to you.\n\nOnce we have measured and plotted out the best shape for your brows & face, we choose the most suitable pigment colour in order for your new brows to settle & sit naturally alongside your existing brow once healed!\n\nOther semi-permanent make up treatments include freckle tattooing & areola tattooing.',
                buttonLabel: '', buttonUrl: '', imageUrl: img('whatsapp-image-2024-07-01-at-11-27-35.jpg').url, imageAlt: img('whatsapp-image-2024-07-01-at-11-27-35.jpg').alt
            }),
            pics(['whatsapp-image-2024-07-01-at-11-27-36-1.jpg', 'semi-perm-freckles.jpg', 'whatsapp-image-2024-07-01-at-11-27-34.jpg', 'whatsapp-image-2024-07-01-at-11-26-18.jpg']),
            book()
        ]
    },
    {
        title: 'Beauty by Charlotte', path: '/beauty-by-charlotte',
        seo: 'BIAB and gel nails, pedicures, body waxing and lash and brow treatments with Charlotte at For Beauty’s Sake.',
        blocks: [
            banner('Nails by Charlotte', 'Beauty by Charlotte'),
            b('imageText', {
                imageSide: 'left', imageStyle: 'plain', eyebrow: '', heading: 'The services I offer',
                body: '- BIAB and gel nails\n- Pedicures\n- Body waxing\n- Lash and brow treatments\n\nMy most popular treatment is BIAB nails (builder gel). I love helping clients grow their natural nails as well as creating beautiful sets of nails and doing cute and funky designs!',
                buttonLabel: '', buttonUrl: '', imageUrl: img('photo-2024-10-09-22-05-47.jpg').url, imageAlt: img('photo-2024-10-09-22-05-47.jpg').alt
            }),
            b('imageText', {
                imageSide: 'right', imageStyle: 'plain', eyebrow: '', heading: 'What is BIAB?',
                body: 'BIAB/Builder gel is a thicker consistency compared to regular gel. It protects the natural nail from breakages and chips helping you to grow your natural nails to whatever length and shape you like. This can be infilled every 2-4 weeks, where the length and shape can be altered and a new design can be applied.',
                buttonLabel: '', buttonUrl: '', imageUrl: img('charlotte-nails.jpg').url, imageAlt: img('charlotte-nails.jpg').alt, sectionBg: 'soft'
            }),
            b('cta', { style: 'plain', eyebrow: '', heading: 'Book with Charlotte', text: 'Please visit Charlotte’s Instagram to book directly.', buttonLabel: 'Charlotte’s Instagram', buttonUrl: 'https://www.instagram.com/__beautybycharl/', sectionBg: 'primary', sectionSpace: 'compact' })
        ]
    },
    {
        title: 'Training', path: '/training',
        seo: 'Beauty training courses and masterclass workshops from For Beauty’s Sake, Newton-le-Willows.',
        blocks: [
            banner(NAME, 'Training'),
            b('text', { align: 'centre', size: 'large', eyebrow: '', heading: 'Training courses & masterclass workshops coming soon', body: 'Get in touch to hear first when dates are announced.' }),
            b('cta', { style: 'plain', eyebrow: '', heading: 'Want to know more?', text: '', buttonLabel: 'Get in touch', buttonUrl: '/contact', sectionBg: 'primary', sectionSpace: 'compact' })
        ]
    },
    {
        title: 'Book', path: '/booking',
        seo: 'Book your next treatment at For Beauty’s Sake online: pick a treatment, a date and a time.',
        blocks: [
            banner('What are you waiting for', 'Get booked in today'),
            b('booking', { eyebrow: '', heading: 'Book your appointment today!', intro: 'It is quick and easy to book your next appointment. Just pick your treatment, pick a date and time that suits you and confirm. It’s that simple, what are you waiting for!!', calendar: 'timely' })
        ]
    },
    {
        title: 'Get in touch', path: '/contact',
        seo: 'Contact For Beauty’s Sake at 18a Water Street, Newton-le-Willows: opening hours, email and social media.',
        blocks: [
            banner('Still undecided?', 'Get in touch', 'The best way to reach us is via social media, through Facebook or Instagram. Alternatively, please feel free to email us, or pop in and speak directly with us.'),
            b('hoursMap', { eyebrow: '', heading: 'Opening hours', map: 'embed', sectionSpace: 'compact' }),
            b('form', { eyebrow: '', heading: 'Send us a message', intro: '', formId, layout: 'two', labels: 'small', sectionBg: 'soft', sectionSpace: 'compact' }),
            b('cta', { style: 'plain', eyebrow: '', heading: 'Ready to go?', text: 'If you are happy and want an appointment, get booked in.', buttonLabel: 'Book here', buttonUrl: '/booking', sectionBg: 'primary', sectionSpace: 'compact' })
        ]
    }
]

// ── Menus: the header lists every page, with the treatments in a dropdown; the footer's "Useful links" ──
const item = (label: string, url: string, depth: 0 | 1 = 0, button = false) => ({ id: id(), label, url, depth, ...(button ? { button: true } : {}) })
const header = [
    item('Home', '/'), item('About', '/about'),
    item('Treatments', '/#treatments'), item('Skin treats', '/skin-treats', 1), item('Injectables', '/injectables', 1), item('Lashes & brows', '/lash-brow-treatments', 1), item('Semi permanent makeup', '/semi-perm-makeup', 1),
    item('Beauty by Charlotte', '/beauty-by-charlotte'), item('Training', '/training'), item('Get in touch', '/contact'), item('Book appointment', '/booking', 0, true)
]
const footer = [item('About', '/about'), item('Treatments', '/#treatments'), item('Beauty by Charlotte', '/beauty-by-charlotte'), item('Training', '/training'), item('Contact', '/contact'), item('Bookings', '/booking')]

// ── Write it all ──
const pageRows = pages.map((p, i) => {
    const blocks = JSON.stringify(cleanBlocks(p.blocks))
    return sql`insert into pages (site_id, title, path, position, status, blocks, published_blocks, published_at, seo_description, updated_by) values (${siteId}, ${p.title}, ${p.path}, ${i}, 'published', ${blocks}, ${blocks}, now(), ${p.seo}, ${admin.id})`
})
const mediaInserts = mediaRows.map((m: any) => sql`insert into media (id, site_id, key, filename, content_type, size, width, height, alt, favourite, categories, uploaded_by) values (${m.id}, ${siteId}, ${m.key}, ${m.filename}, ${m.type}, ${m.size}, ${m.width}, ${m.height}, ${m.alt}, false, ${[]}, ${admin.id})`)
const menuUpsert = sql`insert into menus (site_id, slot, items) values (${siteId}, 'header', ${JSON.stringify(header)}), (${siteId}, 'footer', ${JSON.stringify(footer)}), (${siteId}, 'legal', '[]') on conflict (site_id, slot) do update set items = excluded.items, updated_at = now()`
const hidden = ['blog', 'projects', 'food']

if (update) {
    await sql.transaction([
        sql`update sites set theme = ${JSON.stringify(theme)}, business = ${JSON.stringify(business)}, socials = ${JSON.stringify(socials)}, integrations = ${JSON.stringify(integrations)}, hidden_sections = ${hidden}, updated_at = now() where id = ${siteId}`,
        existingForm
            ? sql`update forms set name = ${form.name}, fields = ${JSON.stringify(form.fields)}, submit_label = ${form.submitLabel}, success_message = ${form.successMessage}, updated_at = now() where id = ${formId}`
            : sql`insert into forms (id, site_id, name, fields, submit_label, success_message) values (${formId}, ${siteId}, ${form.name}, ${JSON.stringify(form.fields)}, ${form.submitLabel}, ${form.successMessage})`,
        ...mediaInserts,
        sql`delete from pages where site_id = ${siteId} and kind = 'page'`,
        ...pageRows,
        menuUpsert
    ])
} else {
    await sql.transaction([
        sql`insert into sites (id, name, slug, billing_user_id, theme, business, socials, integrations, hidden_sections) values (${siteId}, ${NAME}, ${SLUG}, ${admin.id}, ${JSON.stringify(theme)}, ${JSON.stringify(business)}, ${JSON.stringify(socials)}, ${JSON.stringify(integrations)}, ${hidden})`,
        sql`insert into site_members (site_id, user_id, role) values (${siteId}, ${admin.id}, 'owner')`,
        sql`insert into forms (id, site_id, name, fields, submit_label, success_message) values (${formId}, ${siteId}, ${form.name}, ${JSON.stringify(form.fields)}, ${form.submitLabel}, ${form.successMessage})`,
        ...mediaInserts,
        ...pageRows,
        menuUpsert
    ])
}
console.log(`${update ? 'Updated' : 'Built'} ${NAME} (${prod ? 'live' : 'dev'}): site ${siteId}, ${pages.length} pages`)
