// danhorne.co.uk: puts the illustrations in scripts/sites/danhorne-art/ in the media library and on the pages
// (home banner and "The short version", and the Work, About and Contact banners). Changes only those pictures
// and the banner layouts, so words edited in the CMS are kept. Safe to run again.
//
//   node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/sites/danhorne-art.ts [--prod]
//
// Saves the pages to .data/backups/ first, and every page it publishes gets a version the CMS can go back to.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { neon } from '@neondatabase/serverless'
import { cleanBlocks, safeUrl } from '../../shared/utils/blockTypes'
import { GOOGLE_FONTS_RAW } from '../../shared/utils/googleFonts'
import { APP_STORES, SOCIAL_NETWORKS } from '../../shared/types'

Object.assign(globalThis, { safeUrl, GOOGLE_FONTS_RAW, SOCIAL_NETWORKS, APP_STORES })

const prod = process.argv.includes('--prod')
const url = prod ? process.env.PROD_DATABASE_URL_UNPOOLED : process.env.NUXT_DATABASE_URL
if (!url) throw new Error(prod ? 'PROD_DATABASE_URL_UNPOOLED is not set' : 'NUXT_DATABASE_URL is not set')
const sql = neon(url)
const FOLDER = 'scripts/sites/danhorne-art'

type Block = { id: string, type: string, props: Record<string, unknown> }

const ART = {
    studio: { file: 'danhorne-art-studio.png', from: 'hero-studio.png', alt: 'Illustration of a website and a phone app being built, with a cursor and a tick' },
    desk: { file: 'danhorne-art-desk.png', from: 'desk.png', alt: 'Illustration of a desk with a laptop showing code, a coffee, a plant and sticky notes' },
    work: { file: 'danhorne-art-work.png', from: 'work.png', alt: 'Illustration of a stack of website project cards' },
    contact: { file: 'danhorne-art-contact.png', from: 'contact.png', alt: 'Illustration of chat messages and a paper plane' },
    about: { file: 'danhorne-art-about.png', from: 'about.png', alt: 'Cartoon of Dan, smiling, in a coral circle' }
} as const

const [site] = await sql`select id from sites where slug = 'danhorne' and deleted_at is null`
if (!site) throw new Error('No danhorne site in this database')
const siteId: string = site.id
const pages = await sql`select id, path, title, blocks, published_blocks from pages where site_id = ${siteId} and path in ('/', '/work', '/about', '/contact')`

mkdirSync('.data/backups', { recursive: true })
const backup = `.data/backups/danhorne-art-${prod ? 'prod' : 'dev'}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
writeFileSync(backup, JSON.stringify(pages, null, 1))
console.log(`Saved the pages to ${backup}`)

// ── Media library ──
const have = await sql`select filename, key from media where site_id = ${siteId}`
const src: Record<keyof typeof ART, string> = {} as Record<keyof typeof ART, string>
for (const [name, a] of Object.entries(ART) as [keyof typeof ART, typeof ART[keyof typeof ART]][]) {
    const found = have.find(h => h.filename === a.file)
    if (found) {
        src[name] = `/media/${found.key}`
        continue
    }
    const path = join(FOLDER, a.from)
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
    await sql`insert into media (id, site_id, key, filename, content_type, size, width, height, alt) values (${mediaId}, ${siteId}, ${key}, ${a.file}, 'image/png', ${data.length}, ${width}, ${height}, ${a.alt})`
    src[name] = `/media/${key}`
    console.log(`Stored ${a.file}`)
}

// ── Pages ──
const picture = (name: keyof typeof ART) => ({ imageUrl: src[name], imageAlt: ART[name].alt })
function withArt(path: string, blocks: Block[]): Block[] {
    let firstImageText = true
    return blocks.map((b) => {
        if (b.type === 'hero') {
            const art = path === '/' ? 'studio' : path === '/work' ? 'work' : path === '/about' ? 'about' : path === '/contact' ? 'contact' : null
            if (!art) return b
            return { ...b, props: { ...b.props, layout: 'split', imageStyle: 'rounded', ...picture(art) } }
        }
        if (path === '/' && b.type === 'imageText' && firstImageText) {
            firstImageText = false
            return { ...b, props: { ...b.props, ...picture('desk') } }
        }
        return b
    })
}

const [owner] = await sql`select user_id from site_members where site_id = ${siteId} and role = 'owner' limit 1`
for (const p of pages) {
    const live = cleanBlocks(withArt(p.path, (p.published_blocks ?? p.blocks) as Block[]))
    const draft = cleanBlocks(withArt(p.path, p.blocks as Block[]))
    await sql.transaction([
        sql`update pages set blocks = ${JSON.stringify(draft)}::jsonb, published_blocks = ${JSON.stringify(live)}::jsonb, published_at = now(), updated_at = now() where id = ${p.id}`,
        sql`insert into page_versions (page_id, site_id, title, blocks, published_by) values (${p.id}, ${siteId}, ${p.title}, ${JSON.stringify(live)}::jsonb, ${owner?.user_id ?? null})`
    ])
    console.log(`Updated ${p.path}`)
}
console.log(prod ? 'Done (live database)' : 'Done (dev database)')
