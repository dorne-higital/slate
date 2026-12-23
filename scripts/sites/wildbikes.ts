// Builds Wild Bikes Cycling Club (Stockton Heath, Warrington), moved from their old Nuxt + Storyblok site, as close to
// it as Slate allows. The words come straight from the old site's published content (stories.json, saved from
// Storyblok's public content API), the photos and documents from web-sized copies of its files.
//
//   node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/sites/wildbikes.ts <folder> [--prod]
//       <folder> holds stories.json, photos/ and docs/. Makes the site (owned by the platform admin). Refuses if it
//       already exists.
//   ... wildbikes.ts <folder> --update [--prod]
//       Rewrites an existing site's look, details, pages, menus and form in place: same owner, same files (any
//       missing one is added). Pages are replaced, so only use it before the club starts editing.
//   ... wildbikes.ts <folder> --replace
//       Dev only: deletes the site and builds it again.
//
// Hand it to its own account afterwards with Admin → Hand over (or scripts/sites/give-site.ts)
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { neon } from '@neondatabase/serverless'
import { cleanBlocks, newBlock, safeUrl } from '../../shared/utils/blockTypes'
import { cleanBusinessDetails } from '../../shared/utils/businessDetails'
import { findGoogleFont, fontCss } from '../../shared/utils/fontCatalogue'
import { GOOGLE_FONTS_RAW } from '../../shared/utils/googleFonts'
import { cleanFormInput } from '../../shared/utils/forms'
import { cleanSocials, cleanTheme } from '../../shared/utils/siteTheme'
import { APP_STORES, SOCIAL_NETWORKS } from '../../shared/types'

// Shared code expects Nuxt's auto-imports
Object.assign(globalThis, { safeUrl, GOOGLE_FONTS_RAW, SOCIAL_NETWORKS, APP_STORES })

const prod = process.argv.includes('--prod')
const replace = process.argv.includes('--replace')
const update = process.argv.includes('--update')
const folder = process.argv.slice(2).find(a => !a.startsWith('--'))
if (!folder) throw new Error('Give the folder holding stories.json, photos/ and docs/')
if (prod && replace) throw new Error('--replace is for the dev database only')
const url = prod ? process.env.PROD_DATABASE_URL_UNPOOLED : process.env.NUXT_DATABASE_URL
if (!url) throw new Error(prod ? 'PROD_DATABASE_URL_UNPOOLED is not set' : 'NUXT_DATABASE_URL is not set')
const sql = neon(url)
const SLUG = 'wild-bikes'
const NAME = 'Wild Bikes Cycling Club'
const id = () => crypto.randomUUID()

// ── The old site's content ──
type Node = { type?: string, text?: string, content?: Node[], marks?: { type: string, attrs?: Record<string, any> }[], attrs?: Record<string, any> }
type Blok = Record<string, any> & { component: string }
const stories = JSON.parse(readFileSync(join(folder, 'stories.json'), 'utf8')).stories as { full_slug: string, content: Blok }[]
const story = (slug: string) => {
    const s = stories.find(x => x.full_slug === slug)
    if (!s) throw new Error(`No ${slug} page in stories.json`)
    return s.content.body as Blok[]
}
const find = (body: Blok[], component: string, n = 0) => {
    const found = body.filter(b => b.component === component)[n]
    if (!found) throw new Error(`No ${component} #${n}`)
    return found
}
// Storyblok rich text to Slate's markdown: paragraphs, bold, links and bullet lists
function link(m: { attrs?: Record<string, any> }) {
    const a = m.attrs ?? {}
    if (a.linktype === 'story') return `/${String(a.cached_url ?? a.story?.full_slug ?? '').replace(/^\/+|\/+$/g, '')}`.replace(/^\/home$/, '/')
    if (a.linktype === 'email') return `mailto:${String(a.href ?? '').replace(/^mailto:/, '')}`
    return String(a.href ?? '')
}
function inline(n: Node): string {
    if (n.type === 'hard_break') return '\n'
    if (n.type !== 'text') return (n.content ?? []).map(inline).join('')
    let t = n.text ?? ''
    for (const m of n.marks ?? []) {
        const lead = t.match(/^\s*/)![0], tail = t.match(/\s*$/)![0], core = t.trim()
        if (!core) continue
        if (m.type === 'bold') t = `${lead}**${core}**${tail}`
        if (m.type === 'link') t = `${lead}[${core.replace(/^\*\*|\*\*$/g, '')}](${link(m)})${tail}`
    }
    return t
}
function md(doc?: Node): string {
    if (!doc?.content) return ''
    return doc.content.map((n) => {
        if (n.type === 'bullet_list' || n.type === 'ordered_list') return (n.content ?? []).map(li => `- ${(li.content ?? []).map(p => (p.content ?? []).map(inline).join('').trim()).join(' ')}`).join('\n')
        if (n.type === 'heading') return `### ${(n.content ?? []).map(inline).join('').trim()}`
        return (n.content ?? []).map(inline).join('').replace(/ {2,}/g, ' ').trim()
    }).filter(Boolean).join('\n\n')
}
const words = (b: Blok) => md(b.description)
// A block's child blocks (Storyblok names the list differently on each: columns, stat, rides, tile, faq…)
const kids = (b: Blok) => (Object.values(b).find(v => Array.isArray(v) && v[0]?.component) ?? []) as Blok[]
const old = (u: string) => u.split('/').pop()!.toLowerCase().replace(/\.(jpeg|png)$/, '.jpg').replace(/^img_0320\.jpg$/, 'img_0320.jpg')

// ── Files: photos (web-sized, see the folder) and the club's PDF documents ──
const FILES: { file: string, alt: string, dir?: 'docs', categories?: string[] }[] = [
    { file: 'main-logo.png', alt: 'Wild Bikes Cycling Club' },
    { file: 'british-cycling.png', alt: 'HSBC UK British Cycling affiliated club' },
    { file: 'cyclinguk.jpg', alt: 'Cycling UK' },
    { file: 'club-at-mull-09082026.jpg', alt: 'Club riders lined up with their bikes on a brick square', categories: ['Slideshow'] },
    { file: 'wbcc-003.jpg', alt: 'Riders crossing a stone bridge in low autumn sun', categories: ['Slideshow'] },
    { file: 'img_9671.jpg', alt: 'A mountain biker riding down a forest trail', categories: ['Slideshow'] },
    { file: 'wbcc-023.jpg', alt: 'The club gathered below a stone monument on a hilltop', categories: ['Slideshow'] },
    { file: 'wbcc-mixed-group-2.jpg', alt: 'Smiling riders in club kit on a sunny village street', categories: ['Slideshow'] },
    { file: 'wbcc-019.jpg', alt: 'Two riders climbing a misty moorland road', categories: ['Slideshow'] },
    { file: 'wbcc-011.jpg', alt: 'Club members in orange kit with their bikes on a village green' },
    { file: 'wbcc-mixed-group-1.jpg', alt: 'A group selfie of riders in helmets and club kit' },
    { file: 'wbcc-015a.jpg', alt: 'Two riders on a mountain road in Mallorca' },
    { file: 'wbcc-020.jpg', alt: 'Riders wrapped in blankets at a café table' },
    { file: 'img_9672.jpg', alt: 'A mountain biker on a gravel forest track' },
    { file: 'img_9668.jpg', alt: 'A mountain biker riding over a wooden feature' },
    { file: 'wbcc-006.jpg', alt: 'Two club members with a drink at a pub table' },
    { file: 'wbcc-001.jpg', alt: 'The club lined up outside a country pub' },
    { file: 'wbcc-002a.jpg', alt: 'Three riders smiling for a selfie' },
    { file: 'img_0320.jpg', alt: 'Two espresso cups in the club’s orange and black colours' },
    { file: 'wbcc-016.jpg', alt: 'Riders in club kit taking a break in the sun' },
    { file: 'wbcc-018.jpg', alt: 'A quiet road winding across open moorland' },
    { file: 'wbcc-014.jpg', alt: 'The club lined up on a moorland ridge' },
    { file: 'mtb.jpg', alt: 'Mountain bikers smiling for a selfie on a hillside' },
    { file: 'gravel-image.jpg', alt: 'A gravel rider beside a carved stone marker high above the valley' },
    { file: 'wbcc-010.jpg', alt: 'Riders by ornate stone gates' },
    { file: 'wbcc-ride-rules-2026.pdf', alt: 'WBCC Ride Rules', dir: 'docs' },
    { file: 'wbcc-ride-etiquette-2026.pdf', alt: 'WBCC Ride Etiquette', dir: 'docs' },
    { file: 'wbcc-mtb-guidelines-2026.pdf', alt: 'WBCC MTB Guidelines', dir: 'docs' },
    { file: 'wbcc-guest-registration-form-2026.pdf', alt: 'WBCC Guest Registration Form', dir: 'docs' },
    { file: 'wbcc-dealing-with-an-accident-2026.pdf', alt: 'Dealing with an accident', dir: 'docs' }
]
const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', pdf: 'application/pdf' }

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
const mediaRows: { id: string, key: string, filename: string, type: string, size: number, width: number | null, height: number | null, alt: string, categories: string[] }[] = []
for (const f of FILES) {
    const found = have.find(h => h.filename === f.file)
    if (found) {
        media[f.file] = { url: `/media/${found.key}`, alt: found.alt ?? f.alt }
        continue
    }
    const path = join(folder, f.dir ?? 'photos', f.file)
    const data = readFileSync(path)
    const ext = f.file.split('.').pop()!
    const mediaId = id()
    const key = `${siteId}/${mediaId}.${ext}`
    let width: number | null = null, height: number | null = null
    if (ext !== 'pdf') {
        const dims = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', path]).toString()
        width = Number(/pixelWidth: (\d+)/.exec(dims)?.[1]) || null
        height = Number(/pixelHeight: (\d+)/.exec(dims)?.[1]) || null
    }
    if (prod) {
        // Nitro's storage keeps "a/b" as "a:b" in R2, so files put there directly must use the same name
        execFileSync('npx', ['wrangler', 'r2', 'object', 'put', `slate-media/${key.replace(/\//g, ':')}`, '--file', path, '--content-type', TYPES[ext]!, '--remote'], { stdio: 'ignore', env: { ...process.env, CI: 'true' } })
    } else {
        mkdirSync(join('.data/media', siteId), { recursive: true })
        writeFileSync(join('.data/media', key), data)
    }
    mediaRows.push({ id: mediaId, key, filename: f.file, type: TYPES[ext]!, size: data.length, width, height, alt: f.alt, categories: f.categories ?? [] })
    media[f.file] = { url: `/media/${key}`, alt: f.alt }
    process.stdout.write('.')
}
console.log(` ${mediaRows.length} new files stored`)
const img = (file: string) => {
    const m = media[file]
    if (!m) throw new Error(`No file ${file}`)
    return m
}
const pic = (file: string, key = 'imageUrl', altKey = 'imageAlt') => ({ [key]: img(file).url, [altKey]: img(file).alt })
// An old Storyblok address to our copy, by file name
const fromOld = (u: string) => img(old(u))

// ── Look: the club's orange on near-white, slate-navy bands and footer; Funnel Sans headings in capitals,
//    Montserrat for text; square buttons, softly rounded cards; a see-through header over the photos ──
const theme = cleanTheme({
    primary: '#E27609', dark: '#0F172A', background: '#F8FAFC', soft: '#F1F5F9', text: '#1E293B', accent: '#1E293B',
    tints: ['#BBF7D0', '#FED7AA', '#E2E8F0', '#FDE68A'],
    headingFont: 'Funnel Sans', bodyFont: 'Montserrat', corners: 'soft', headingWeight: 'bold', headingCase: 'uppercase', buttonCase: 'capitalize',
    labelStyle: 'plain', titleSize: 'large', navCase: 'none',
    logo: img('main-logo.png').url, logoHeight: 56, favicon: img('main-logo.png').url,
    headerMode: 'overlay', headerOverlayText: 'light', headerColour: 'dark', headerSticky: true, headerGlass: true, headerLine: false,
    footerColour: 'dark', footerStyle: 'simple', closing: true
})
for (const key of ['headingFont', 'bodyFont'] as const) {
    const f = findGoogleFont(theme[key])
    if (!f) throw new Error(`Font ${theme[key]} not found`)
    Object.assign(theme, { [`${key}Css`]: fontCss(f), [`${key}Kind`]: f.kind })
}
// The email is the one already public on their old site (FAQs)
const business = cleanBusinessDetails({ email: 'wildbikesclub@gmail.com' })
const socials = cleanSocials({})

// ── The contact form, as on the old site ──
const form = cleanFormInput({
    name: 'Contact us',
    fields: [
        { label: 'First name', kind: 'text', required: true },
        { label: 'Last name', kind: 'text', required: true },
        { label: 'Email address', kind: 'email', required: true },
        { label: 'Contact number', kind: 'phone', required: true },
        { label: 'Message', kind: 'textarea', required: true }
    ],
    submitLabel: 'Send message',
    successMessage: 'Thanks, we’ve got your message. Someone from the club will be in touch soon.'
})
const [existingForm] = update ? await sql`select id from forms where site_id = ${siteId} order by created_at limit 1` : []
const formId: string = existingForm?.id ?? id()

// ── Pages ──
const b = (type: string, props: Record<string, unknown> = {}) => ({ id: id(), type, props: { ...newBlock(type).props, ...props } })
// Every inner page opens with the moorland road photo, its bottom edge cut into a point
const header = (heading: string) => b('hero', {
    layout: 'photo', eyebrow: '', heading, text: '', buttonLabel: '', buttonUrl: '', button2Label: '', button2Url: '',
    ...pic('wbcc-018.jpg'), shade: 'medium', overlay: 'black', overlayStyle: 'even', inset: 'none', height: 'short', shape: 'point'
})
const text = (body: string, props: Record<string, unknown> = {}) => b('text', { align: 'centre', size: 'normal', eyebrow: '', heading: '', body, ...props })
const picText = (blok: Blok, file: string, side: 'left' | 'right', props: Record<string, unknown> = {}) => b('imageText', {
    imageSide: side, imageStyle: 'plain', eyebrow: '', heading: blok.subheading ?? '', body: words(blok), ticks: '', buttonLabel: '', buttonUrl: '', ...pic(file), sectionBg: 'dark', ...props
})

const home = story('home')
const homeWords = home.filter(x => x.component === 'TextColumns').map(x => words(kids(x)[0]!))
const overlay = find(home, 'TextImageOverlay')
const stats = find(home, 'StatGrid')
const gallery = find(home, 'InlineGallery')

const rides = story('rides')
const tabs = find(rides, 'RideTabs')
const [spond, rwgps] = rides.filter(x => x.component === 'TextImageFluid')
const LEVEL: Record<string, string> = { casual: 'Casual', intermediate: 'Intermediate', advanced: 'Advanced' }

const membership = story('membership')
const mCols = membership.filter(x => x.component === 'TextColumns')
const usps = find(membership, 'UspTileGrid')
const [committee, kit] = membership.filter(x => x.component === 'TextImageFluid')

const guidelines = story('club-guidelines')
const gCols = guidelines.filter(x => x.component === 'TextColumns')
const docs = find(guidelines, 'IconTileStack')

const routes = story('routes')
const [rIntro, rAfter] = routes.filter(x => x.component === 'TextColumns')
const [rDevice, rCollections] = routes.filter(x => x.component === 'TextImageFluid')

const faqs = story('faqs')
const faqStack = find(faqs, 'FaqStack')
const faqAfter = faqs.filter(x => x.component === 'TextColumns').map(x => words(kids(x)[0]!)).join('\n\n')
const TOPIC: Record<string, string> = { ride: 'Rides', membership: 'Membership', help: 'Help', route: 'Routes', insurance: 'Insurance', cancellation: 'Cancellations' }

const pages: { title: string, path: string, seo: string, blocks: unknown[] }[] = [
    {
        title: 'Home', path: '/',
        seo: 'A friendly cycling club in Stockton Heath, Warrington: road, coffee, gravel and mountain bike rides for all abilities, with three free taster rides.',
        blocks: [
            b('hero', {
                layout: 'photo', eyebrow: '', heading: 'Wildbikes Cycling Club', text: '**STOCKTON HEATH WARRINGTON**',
                buttonLabel: 'Join us', buttonUrl: '/membership', button2Label: 'View rides', button2Url: '/rides',
                ...pic('club-at-mull-09082026.jpg'), slides: 'Slideshow', shade: 'medium', overlay: 'black', overlayStyle: 'even', inset: 'none', height: 'screen', shape: ''
            }),
            text(homeWords[0]!),
            b('hero', {
                layout: 'card', eyebrow: '', heading: '', text: words(overlay), buttonLabel: '', buttonUrl: '', button2Label: '', button2Url: '',
                ...pic(old(overlay.backgroundImage.filename)), cardSide: 'left', panel: 'dark', inset: 'none', height: 'tall', shape: ''
            }),
            text(homeWords[1]!),
            b('stats', { eyebrow: '', heading: '', align: 'centre', size: 'large', items: kids(stats).map((s: Blok) => ({ value: s.title, label: s.label })), sectionBg: 'dark', sectionSpace: 'compact' }),
            b('gallery', {
                eyebrow: '', heading: '', columns: '4', shape: 'square', captions: 'normal',
                items: kids(gallery).map((g: Blok) => ({ url: fromOld(g.image.filename).url, alt: fromOld(g.image.filename).alt, caption: '' })),
                sectionBg: 'soft'
            })
        ]
    },
    {
        title: 'Rides', path: '/rides',
        seo: 'Wild Bikes rides: a Saturday coffee ride, Active, Intermediate and Club road rides on Sundays, Thursday mountain biking and gravel days.',
        blocks: [
            header('Rides'),
            b('tabs', {
                eyebrow: '', heading: '', intro: '', tabStyle: 'pills', imageSide: 'left',
                items: kids(tabs).map((r: Blok) => ({
                    label: r.heading, title: '', badge: LEVEL[r.difficulty] ?? '',
                    facts: kids(r).map((s: Blok) => `${s.value} | ${s.label}`).join('\n'),
                    text: words(r), buttonLabel: '', buttonUrl: '', imageUrl: fromOld(r.image.filename).url, imageAlt: fromOld(r.image.filename).alt
                }))
            }),
            picText(spond!, 'wbcc-001.jpg', 'right'),
            text(words(kids(find(rides, 'TextColumns'))[0]!)),
            picText(rwgps!, 'wbcc-003.jpg', 'left')
        ]
    },
    {
        title: 'Membership', path: '/membership',
        seo: 'Join Wild Bikes Cycling Club: three free taster rides, then £21 a year, with discounts at Cheshire Cycles and Ron Spencer Cycles and club kit.',
        blocks: [
            header('Membership'),
            text(words(kids(mCols[0]!)[0]!)),
            b('featureGrid', {
                eyebrow: '', heading: usps.subheading || 'Benefits of joining Wild Bikes Cycling Club', intro: '', columns: '3', style: 'cards',
                items: kids(usps).map((u: Blok) => ({ icon: 'check', title: '', text: words(u) }))
            }),
            picText(committee!, 'wbcc-001.jpg', 'right'),
            picText(kit!, 'wbcc-016.jpg', 'left'),
            b('steps', {
                eyebrow: mCols[1]!.subheading || '', heading: mCols[1]!.heading || 'Looking to join?', intro: '', style: 'ruled',
                items: kids(mCols[1]!).map((c: Blok, i: number) => ({ title: '', text: words(c) })),
                sectionBg: 'dark'
            }),
            text(mCols.slice(2).flatMap(c => kids(c).map(words)).join('\n\n'), { align: 'left' })
        ]
    },
    {
        title: 'Club guidelines', path: '/club-guidelines',
        seo: 'Wild Bikes Cycling Club ride rules, ride etiquette, MTB guidelines, guest registration form and what to do after an accident.',
        blocks: [
            header('Club Guidelines'),
            text(words(kids(gCols[0]!)[0]!)),
            b('downloads', {
                eyebrow: '', heading: '', intro: '', style: 'tiles',
                items: kids(docs).map((d: Blok) => ({ title: d.title, url: img(String(d.file?.url ?? '').split('/').pop()!.toLowerCase()).url, note: '' }))
            }),
            text(gCols.slice(1).flatMap(c => kids(c).map(words)).join('\n\n'), { align: 'left', heading: gCols[1]?.heading || 'Disclaimer', sectionBg: 'dark' })
        ]
    },
    {
        title: 'Routes', path: '/routes',
        seo: 'Wild Bikes Cycling Club’s free route library on Ride with GPS: road, gravel and MTB routes from Stockton Heath.',
        blocks: [
            header('Routes'),
            text(words(kids(rIntro!)[0]!)),
            picText(rDevice!, 'wbcc-001.jpg', 'right'),
            picText(rCollections!, 'wbcc-010.jpg', 'left'),
            text(words(kids(rAfter!)[0]!))
        ]
    },
    {
        title: 'FAQs', path: '/faqs',
        seo: 'Questions about riding with Wild Bikes Cycling Club: taster rides, where we meet, membership, insurance, routes and cycle computers.',
        blocks: [
            header('FAQs'),
            b('faq', {
                eyebrow: '', heading: '', intro: '', style: 'rows', open: 'one', search: 'yes', topics: 'yes',
                items: kids(faqStack).map((f: Blok) => ({ question: f.question, answer: md(f.answer), topic: (f.category ?? []).map((c: string) => TOPIC[c] ?? c).join(', ') }))
            }),
            ...(faqAfter ? [text(faqAfter, { sectionSpace: 'compact' })] : [])
        ]
    },
    {
        title: 'Contact us', path: '/contact-us',
        seo: 'Get in touch with Wild Bikes Cycling Club in Stockton Heath, Warrington, about rides, membership or anything else.',
        blocks: [
            header('Contact Us'),
            b('form', { eyebrow: '', heading: '', intro: '', formId, layout: 'two', labels: 'small' })
        ]
    }
]

// Above the footer on every page: the British Cycling and Cycling UK badges, as on the old site
const closing = [b('logos', {
    eyebrow: '', heading: '', style: 'logos', align: 'centre',
    items: [
        { name: 'British Cycling', logo: img('british-cycling.png').url, url: 'https://www.britishcycling.org.uk/' },
        { name: 'Cycling UK', logo: img('cyclinguk.jpg').url, url: 'https://www.cyclinguk.org/' }
    ],
    sectionBg: 'dark', sectionSpace: 'compact'
})]

// ── Menus: every page in the header and the footer ──
const item = (label: string, url: string) => ({ id: id(), label, url, depth: 0 })
const links = () => [item('Home', '/'), item('Rides', '/rides'), item('Membership', '/membership'), item('Club Guidelines', '/club-guidelines'), item('Routes', '/routes'), item('FAQs', '/faqs'), item('Contact Us', '/contact-us')]

// ── Write it all ──
const pageRows = pages.map((p, i) => {
    const blocks = JSON.stringify(cleanBlocks(p.blocks))
    return sql`insert into pages (site_id, title, path, position, status, blocks, published_blocks, published_at, seo_description, updated_by) values (${siteId}, ${p.title}, ${p.path}, ${i}, 'published', ${blocks}, ${blocks}, now(), ${p.seo}, ${admin.id})`
})
const closingBlocks = JSON.stringify(cleanBlocks(closing))
const closingRow = sql`insert into pages (site_id, title, path, position, status, kind, blocks, published_blocks, published_at, updated_by) values (${siteId}, 'Closing section', '/_closing', 0, 'published', 'system', ${closingBlocks}, ${closingBlocks}, now(), ${admin.id})`
const mediaInserts = mediaRows.map(m => sql`insert into media (id, site_id, key, filename, content_type, size, width, height, alt, favourite, categories, uploaded_by) values (${m.id}, ${siteId}, ${m.key}, ${m.filename}, ${m.type}, ${m.size}, ${m.width}, ${m.height}, ${m.alt}, false, ${m.categories}, ${admin.id})`)
const menuUpsert = sql`insert into menus (site_id, slot, items) values (${siteId}, 'header', ${JSON.stringify(links())}), (${siteId}, 'footer', ${JSON.stringify(links())}), (${siteId}, 'legal', '[]') on conflict (site_id, slot) do update set items = excluded.items, updated_at = now()`
const hidden = ['blog', 'projects', 'food']

if (update) {
    await sql.transaction([
        sql`update sites set theme = ${JSON.stringify(theme)}, business = ${JSON.stringify(business)}, socials = ${JSON.stringify(socials)}, hidden_sections = ${hidden}, updated_at = now() where id = ${siteId}`,
        existingForm
            ? sql`update forms set name = ${form.name}, fields = ${JSON.stringify(form.fields)}, submit_label = ${form.submitLabel}, success_message = ${form.successMessage}, updated_at = now() where id = ${formId}`
            : sql`insert into forms (id, site_id, name, fields, submit_label, success_message) values (${formId}, ${siteId}, ${form.name}, ${JSON.stringify(form.fields)}, ${form.submitLabel}, ${form.successMessage})`,
        ...mediaInserts,
        sql`delete from pages where site_id = ${siteId} and (kind = 'page' or (kind = 'system' and path = '/_closing'))`,
        ...pageRows,
        closingRow,
        menuUpsert
    ])
} else {
    await sql.transaction([
        sql`insert into sites (id, name, slug, billing_user_id, theme, business, socials, hidden_sections) values (${siteId}, ${NAME}, ${SLUG}, ${admin.id}, ${JSON.stringify(theme)}, ${JSON.stringify(business)}, ${JSON.stringify(socials)}, ${hidden})`,
        sql`insert into site_members (site_id, user_id, role) values (${siteId}, ${admin.id}, 'owner')`,
        sql`insert into forms (id, site_id, name, fields, submit_label, success_message) values (${formId}, ${siteId}, ${form.name}, ${JSON.stringify(form.fields)}, ${form.submitLabel}, ${form.successMessage})`,
        ...mediaInserts,
        ...pageRows,
        closingRow,
        menuUpsert
    ])
}
console.log(`${update ? 'Updated' : 'Built'} ${NAME} (${prod ? 'live' : 'dev'}): site ${siteId}, ${pages.length} pages`)
