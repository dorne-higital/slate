// danhorne.co.uk: the "friendly studio" look (Dec 2026). Works on the pages as they are now, changing only
// what the look needs, so any words edited in the CMS are kept. Safe to run again.
//
//   node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/sites/danhorne.ts <logo folder> [--prod]
//
// The logo folder holds the recoloured images: danhorne-logo-coral.png, danhorne-logo-coral-light.png and
// favicon-dh-coral.png. Before changing anything it saves the site's theme, menus and pages to
// .data/backups/danhorne-<time>.json; every page it publishes also gets a version, so the CMS can go back.
//
// The new Questions and answers block goes in the home page's draft only: its answers are placeholders,
// so it shows on the live site once the answers are written and the page is published.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { neon } from '@neondatabase/serverless'
import { cleanBlocks, safeUrl } from '../../shared/utils/blockTypes'
import { cleanTheme } from '../../shared/utils/siteTheme'
import { GOOGLE_FONTS_RAW } from '../../shared/utils/googleFonts'
import { APP_STORES, SOCIAL_NETWORKS } from '../../shared/types'

// Shared code expects Nuxt's auto-imports
Object.assign(globalThis, { safeUrl, GOOGLE_FONTS_RAW, SOCIAL_NETWORKS, APP_STORES })

const prod = process.argv.includes('--prod')
const folder = process.argv.slice(2).find(a => !a.startsWith('--'))
if (!folder) throw new Error('Give the folder with the recoloured logos')
const url = prod ? process.env.PROD_DATABASE_URL_UNPOOLED : process.env.NUXT_DATABASE_URL
if (!url) throw new Error(prod ? 'PROD_DATABASE_URL_UNPOOLED is not set' : 'NUXT_DATABASE_URL is not set')
const sql = neon(url)

type Props = Record<string, unknown>
type Block = { id: string, type: string, props: Props }

const [site] = await sql`select id, theme from sites where slug = 'danhorne' and deleted_at is null`
if (!site) throw new Error('No danhorne site in this database')
const siteId: string = site.id
const pages = await sql`select id, path, title, kind, blocks, published_blocks from pages where site_id = ${siteId}`
const menus = await sql`select slot, items from menus where site_id = ${siteId}`

// ── Backup first ──
mkdirSync('.data/backups', { recursive: true })
const backup = `.data/backups/danhorne-${prod ? 'prod' : 'dev'}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
writeFileSync(backup, JSON.stringify({ theme: site.theme, menus, pages }, null, 1))
console.log(`Saved the current site to ${backup}`)

// ── Logos: stored once (matched by file name) ──
const LOGOS = [
    { file: 'danhorne-logo-coral.png', alt: 'danhorne.' },
    { file: 'danhorne-logo-coral-light.png', alt: 'danhorne. (light, for dark backgrounds)' },
    { file: 'favicon-dh-coral.png', alt: 'dh' }
]
const have = await sql`select filename, key from media where site_id = ${siteId}`
const media: Record<string, string> = {}
for (const l of LOGOS) {
    const found = have.find(h => h.filename === l.file)
    if (found) {
        media[l.file] = `/media/${found.key}`
        continue
    }
    const path = join(folder, l.file)
    const data = readFileSync(path)
    const mediaId = crypto.randomUUID()
    const key = `${siteId}/${mediaId}.png`
    const dims = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', path]).toString()
    const width = Number(/pixelWidth: (\d+)/.exec(dims)?.[1]) || null
    const height = Number(/pixelHeight: (\d+)/.exec(dims)?.[1]) || null
    if (prod) {
        // Nitro's storage keeps "a/b" as "a:b" in R2, so files put there directly must use the same name
        execFileSync('npx', ['wrangler', 'r2', 'object', 'put', `slate-media/${key.replace(/\//g, ':')}`, '--file', path, '--content-type', 'image/png', '--remote'], { stdio: 'ignore', env: { ...process.env, CI: 'true' } })
    } else {
        mkdirSync(join('.data/media', siteId), { recursive: true })
        writeFileSync(join('.data/media', key), data)
    }
    await sql`insert into media (id, site_id, key, filename, content_type, size, width, height, alt) values (${mediaId}, ${siteId}, ${key}, ${l.file}, 'image/png', ${data.length}, ${width}, ${height}, ${l.alt})`
    media[l.file] = `/media/${key}`
    console.log(`Stored ${l.file}`)
}

// ── Theme: new logos, very rounded cards, menu links in a pill ──
const theme = cleanTheme({
    ...site.theme,
    logo: media['danhorne-logo-coral.png'],
    logoOnDark: media['danhorne-logo-coral-light.png'],
    footerLogo: media['danhorne-logo-coral-light.png'],
    favicon: media['favicon-dh-coral.png'],
    cardCorners: 'round',
    headerLinks: 'pill'
})
await sql`update sites set theme = ${JSON.stringify({ ...site.theme, ...theme })}::jsonb, updated_at = now() where id = ${siteId}`
console.log('Theme updated')

// ── Pages ──
const CTA_BUTTON = 'Say hello →'
const ctaCard = (b: Block) => {
    if (b.type !== 'cta') return b
    const label = String(b.props.buttonLabel ?? '')
    return { ...b, props: { ...b.props, style: 'colourCard', sectionBg: '', buttonLabel: label === 'Say hello' ? CTA_BUTTON : label } }
}
const faq: Block = {
    id: 'faq-friendly',
    type: 'faq',
    props: {
        eyebrow: '', heading: 'Questions people ask', intro: 'Not covered here? Just ask — I’ll give you a straight answer.', style: 'rows',
        items: [
            { question: 'How much does a website cost?', answer: '[ANSWER]' },
            { question: 'Can I update the site myself?', answer: '[ANSWER]' },
            { question: 'Do you look after hosting and domains?', answer: '[ANSWER]' },
            { question: 'How long does a new site take?', answer: '[ANSWER]' }
        ],
        sectionBg: '', sectionSpace: '', sectionAnchor: '', sectionReveal: 'fade'
    }
}

/** The page's new live blocks, and its new draft (the same, except the home page draft also has the questions). */
function restyle(path: string, kind: string, blocks: Block[]): { live: Block[], draft: Block[] } {
    let out = blocks.filter(b => b.id !== faq.id)
    if (kind === 'project') {
        out = out.map(ctaCard)
        return { live: out, draft: out }
    }
    if (path === '/') {
        out = out.map((b) => {
            if (b.type === 'hero') return { ...b, props: { ...b.props, layout: 'split', sectionBg: 'soft', imageUrl: '', imageAlt: '', imageStyle: 'rounded', badgeTitle: '7+ years', badgeText: 'building for the web', tag: 'Warrington, UK' } }
            if (b.type === 'featureGrid') return { ...b, props: { ...b.props, style: 'tiles' } }
            if (b.type === 'projects') return { ...b, props: { ...b.props, cards: 'tinted' } }
            return ctaCard(b)
        })
        const draft = [...out]
        const reviews = draft.findIndex(b => b.type === 'reviews')
        draft.splice(reviews >= 0 ? reviews + 1 : draft.findIndex(b => b.type === 'cta'), 0, faq)
        return { live: out, draft }
    }
    if (path === '/work') {
        out = out.map((b) => {
            if (b.type === 'hero') return { ...b, props: { ...b.props, layout: 'left', sectionBg: 'soft', shape: '' } }
            if (b.type === 'projects') return { ...b, props: { ...b.props, cards: 'tinted' } }
            return ctaCard(b)
        })
        return { live: out, draft: out }
    }
    if (path === '/about') {
        out = out.map(b => (b.type === 'hero' ? { ...b, props: { ...b.props, sectionBg: 'soft' } } : ctaCard(b)))
        return { live: out, draft: out }
    }
    if (path === '/contact') {
        // A soft band at the top with the form's heading and intro; the form itself on a card below.
        // No call to action here: it would only link back to this page.
        const form = out.find(b => b.type === 'form')
        if (form && !out.some(b => b.type === 'hero')) {
            const hero: Block = {
                id: 'hero-contact',
                type: 'hero',
                props: {
                    layout: 'left', eyebrow: form.props.eyebrow, heading: form.props.heading, text: form.props.intro,
                    buttonLabel: '', buttonUrl: '', button2Label: '', button2Url: '', imageUrl: '', imageAlt: '', height: 'normal',
                    sectionBg: 'soft', sectionSpace: '', sectionAnchor: '', sectionReveal: ''
                }
            }
            out = [hero, ...out.map(b => (b === form ? { ...b, props: { ...b.props, eyebrow: '', heading: '', intro: '', box: 'card' } } : b))]
        }
        return { live: out, draft: out }
    }
    return { live: out, draft: out }
}

const [owner] = await sql`select user_id from site_members where site_id = ${siteId} and role = 'owner' limit 1`
for (const p of pages) {
    if (p.kind === 'system') continue
    // The live version is restyled from what's live, the draft from the draft, so unpublished edits stay unpublished
    const { live } = restyle(p.path, p.kind, (p.published_blocks ?? p.blocks) as Block[])
    const { draft } = restyle(p.path, p.kind, p.blocks as Block[])
    const cleanLive = cleanBlocks(live)
    const cleanDraft = cleanBlocks(draft)
    if (JSON.stringify(cleanLive) === JSON.stringify(p.published_blocks) && JSON.stringify(cleanDraft) === JSON.stringify(p.blocks)) continue
    await sql.transaction([
        sql`update pages set blocks = ${JSON.stringify(cleanDraft)}::jsonb, published_blocks = ${JSON.stringify(cleanLive)}::jsonb, published_at = now(), updated_at = now() where id = ${p.id}`,
        sql`insert into page_versions (page_id, site_id, title, blocks, published_by) values (${p.id}, ${siteId}, ${p.title}, ${JSON.stringify(cleanLive)}::jsonb, ${owner?.user_id ?? null})`
    ])
    console.log(`Restyled ${p.path}`)
}
console.log(prod ? 'Done (live database)' : 'Done (dev database)')
