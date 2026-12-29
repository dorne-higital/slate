// Adds classes and workshops to the Larchmere Physio & Pilates demo (one of the demo sites on slatecms.co.uk):
// four events, a Classes page with a timetable and cards, a "What's on" list on the home and Pilates pages, and
// Classes in the header menu. Everything is made-up demo content, like the rest of the demo.
//
//   node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/sites/larchmere-events.ts [--prod]
//
// Safe to run again: it stops if the Classes page is already there. Leaves a page alone if it has unpublished changes.
import { neon } from '@neondatabase/serverless'
import { cleanBlocks, newBlock, safeUrl } from '../../shared/utils/blockTypes'
import { cleanEventMeta } from '../../shared/utils/events'
import { cleanFormInput } from '../../shared/utils/forms'
import { APP_STORES, SOCIAL_NETWORKS } from '../../shared/types'

// Shared code expects Nuxt's auto-imports
Object.assign(globalThis, { safeUrl, SOCIAL_NETWORKS, APP_STORES })

const prod = process.argv.includes('--prod')
const url = prod ? process.env.PROD_DATABASE_URL_UNPOOLED : process.env.NUXT_DATABASE_URL
if (!url) throw new Error(prod ? 'PROD_DATABASE_URL_UNPOOLED is not set' : 'NUXT_DATABASE_URL is not set')
const sql = neon(url)

const [site] = await sql`select id, name from sites where slug = 'larchmere-physio' and deleted_at is null` as { id: string, name: string }[]
if (!site) throw new Error('No larchmere-physio site in this database')
if ((await sql`select 1 from pages where site_id = ${site.id} and path = '/events'`).length) {
    console.log('Larchmere already has its events page. Nothing to do.')
    process.exit(0)
}

const pic = (id: string) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1600`
const block = (type: string, props: Record<string, unknown> = {}) => {
    const b = newBlock(type)
    return { ...b, props: { ...b.props, ...props } }
}

// ── The enquiry form every event page uses ──
let [form] = await sql`select id from forms where site_id = ${site.id} and name = 'Event enquiry'` as { id: string }[]
if (!form) {
    const clean = cleanFormInput({
        name: 'Event enquiry',
        fields: [
            { id: crypto.randomUUID(), label: 'Your name', kind: 'text', required: true },
            { id: crypto.randomUUID(), label: 'Email', kind: 'email', required: true },
            { id: crypto.randomUUID(), label: 'Phone', kind: 'phone', required: false },
            { id: crypto.randomUUID(), label: 'Any injuries or anything we should know?', kind: 'textarea', required: false }
        ],
        submitLabel: 'Send',
        successMessage: 'Thanks, we’ve got your details. We’ll be in touch to confirm your place.'
    }) as Record<string, unknown>
    ;[form] = await sql`insert into forms (site_id, name, fields, submit_label, success_message) values (${site.id}, ${clean.name}, ${JSON.stringify(clean.fields)}::jsonb, ${clean.submitLabel}, ${clean.successMessage}) returning id` as { id: string }[]
}

// ── The events ──
const EVENTS = [
    {
        title: 'Mat Pilates for beginners', slug: 'mat-pilates-for-beginners',
        meta: { schedule: 'repeat', repeat: { days: [1, 3], times: [{ start: '18:30', end: '19:30' }], from: '2027-01-05', until: '2027-06-26' }, category: 'Classes', summary: 'A gentle, hour-long mat class for people new to Pilates, taught by one of our physios.', cover: pic('6111580'), coverAlt: 'A Pilates teacher guiding a client through a stretch', place: 'Northwich clinic', price: '£12 a class', who: 'New to Pilates', places: 8 },
        about: 'We start with breathing and posture, then build up slowly to core and hip work you can do at home. Every class is led by a chartered physiotherapist, so tell us about any injuries and we’ll adapt the moves for you.\n\nMats and small kit are provided. Wear something comfortable and bring water. Classes run on Tuesday and Thursday evenings; come to either, or both.'
    },
    {
        title: 'Reformer Pilates', slug: 'reformer-pilates',
        meta: { schedule: 'repeat', repeat: { days: [0, 3], times: [{ start: '12:15', end: '13:00' }], from: '2027-01-04', until: '2027-06-28' }, category: 'Classes', summary: 'Small lunchtime classes of up to six on our reformers, for strength, balance and recovery.', cover: pic('36833354'), coverAlt: 'A calm Pilates studio with reformer machines by the windows', place: 'Northwich clinic', price: '£18 a class', who: 'Done some Pilates before', places: 6 },
        about: 'A 45-minute class on the reformer, with springs adding support or challenge as you need it. With six people at most, your teacher can watch everyone and correct you as you go.\n\nIf you haven’t used a reformer before, book a one-to-one first so we can show you the basics.'
    },
    {
        title: 'Back care workshop', slug: 'back-care-workshop',
        meta: { schedule: 'once', dates: [{ date: '2027-01-23', start: '10:00', end: '12:00' }, { date: '2027-03-06', start: '10:00', end: '12:00' }], category: 'Workshops', summary: 'Two hours on why backs hurt, what helps, and simple exercises to keep yours moving.', cover: pic('7789616'), coverAlt: 'A bright, tidy treatment room with a couch and a desk', place: 'Sandbach clinic', price: '£25', who: 'Anyone with back pain', places: 12, featured: true },
        about: 'Our physios explain what’s really going on with most back pain, and why rest isn’t always best. Then we go through a short routine you can do every day, and leave time for your questions.\n\nYou’ll take home a printed plan. Tea and biscuits included.'
    },
    {
        title: 'Running injury drop-in', slug: 'running-injury-drop-in',
        meta: { schedule: 'once', dates: [{ date: '2027-02-13', start: '09:00', end: '12:00' }, { date: '2027-04-10', start: '09:00', end: '12:00' }], category: 'Clinics', summary: 'Free 15-minute checks for runners with a niggle, before it turns into an injury.', cover: pic('2567016'), coverAlt: 'A runner in a race vest stretching his leg on a rail', place: 'Northwich clinic', price: 'Free', who: 'Runners of any level' },
        about: 'Bring your trainers and tell us what’s bothering you. A physio will watch you move, give you a couple of things to try, and tell you honestly whether it needs treatment.\n\nNo need to book a time: just let us know you’re coming so we can plan the morning.'
    }
]

const [{ last }] = await sql`select coalesce(max(position), 0)::int as last from pages where site_id = ${site.id} and kind <> 'system'` as { last: number }[]
let position = last
const queries = []
for (const e of EVENTS) {
    const blocks = cleanBlocks([
        block('eventHeader'),
        block('text', { eyebrow: '', heading: 'What to expect', body: e.about }),
        block('form', { eyebrow: '', heading: 'Register your interest', intro: 'Pick a date and leave your details. We’ll be in touch to confirm your place.', formId: form!.id, sectionAnchor: 'enquire', sectionBg: 'soft' })
    ])
    const meta = cleanEventMeta(e.meta)
    position++
    queries.push(sql`insert into pages (site_id, title, path, kind, event, position, status, blocks, published_blocks, published_at, seo_description)
        values (${site.id}, ${e.title}, ${`/events/${e.slug}`}, 'event', ${JSON.stringify(meta)}::jsonb, ${position}, 'published', ${JSON.stringify(blocks)}::jsonb, ${JSON.stringify(blocks)}::jsonb, now(), ${meta.summary})`)
}

// ── The Classes page ──
const classes = cleanBlocks([
    block('hero', { layout: 'banner', height: 'short', eyebrow: 'Classes and workshops', heading: 'Classes, workshops and drop-ins', text: 'Small Pilates classes and practical workshops at our Northwich and Sandbach clinics, all led by physiotherapists.', imageUrl: pic('6111580'), imageAlt: 'A Pilates teacher guiding a client through a stretch', overlay: 'dark', shade: 'medium', buttonLabel: '' }),
    block('eventTimetable', { eyebrow: 'Timetable', heading: 'This week’s classes', intro: 'Repeating classes, week by week. Pick one to see the details and register your interest.' }),
    block('eventCards', { eyebrow: 'Coming up', heading: 'Everything we run', intro: '', columns: '2', count: '8', sectionBg: 'soft' }),
    block('cta', {})
])
position++
queries.push(sql`insert into pages (site_id, title, path, kind, position, status, blocks, published_blocks, published_at, seo_description)
    values (${site.id}, 'Classes', '/events', 'page', ${position}, 'published', ${JSON.stringify(classes)}::jsonb, ${JSON.stringify(classes)}::jsonb, now(), 'Pilates classes, back care workshops and running injury drop-ins at Larchmere’s Northwich and Sandbach clinics.')`)

// ── "What's on" on the home and Pilates pages, before their last section ──
async function addSection(path: string, before: string, b: ReturnType<typeof block>) {
    const [page] = await sql`select id, blocks, published_blocks from pages where site_id = ${site.id} and path = ${path}` as { id: string, blocks: { type: string }[], published_blocks: { type: string }[] | null }[]
    if (!page) return console.log(`  no ${path} page, skipped`)
    if (JSON.stringify(page.blocks) !== JSON.stringify(page.published_blocks)) return console.log(`  ${path} has unpublished changes, skipped`)
    const at = page.blocks.findIndex(x => x.type === before)
    const next = [...page.blocks]
    next.splice(at === -1 ? next.length : at, 0, b)
    const clean = cleanBlocks(next)
    queries.push(sql`update pages set blocks = ${JSON.stringify(clean)}::jsonb, published_blocks = ${JSON.stringify(clean)}::jsonb, published_at = now(), updated_at = now() where id = ${page.id}`)
}
await addSection('/', 'reviews', block('eventList', { eyebrow: 'What’s on', heading: 'Classes and workshops', intro: '', group: 'event', count: '4', buttonLabel: 'See all classes', buttonUrl: '/events' }))
await addSection('/treatments/pilates', 'cta', block('eventList', { eyebrow: 'Timetable', heading: 'Upcoming Pilates classes', category: 'Classes', count: '6', buttonLabel: 'See all classes', buttonUrl: '/events' }))

// ── Classes in the header menu, after Treatments ──
const [menu] = await sql`select items from menus where site_id = ${site.id} and slot = 'header'` as { items: { id: string, url: string, depth: number, label: string }[] }[]
if (menu && !menu.items.some(i => i.url === '/events')) {
    const items = [...menu.items]
    const about = items.findIndex(i => i.depth === 0 && i.url === '/about')
    items.splice(about === -1 ? items.length : about, 0, { id: crypto.randomUUID(), url: '/events', depth: 0, label: 'Classes', button: false, newTab: false } as never)
    queries.push(sql`update menus set items = ${JSON.stringify(items)}::jsonb, updated_at = now() where site_id = ${site.id} and slot = 'header'`)
}

await sql.transaction(queries)
console.log(`${prod ? 'LIVE' : 'dev'}: added ${EVENTS.length} events, the Classes page, What’s on sections and the menu link to ${site.name}.`)
