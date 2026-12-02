// Downloads the starting photos listed in shared/utils/starterPhotos.ts from Pexels (1600px on the longer side, from
// Pexels' own image server) and puts them in media storage under starter/{template}/{name}.jpg, where new sites copy
// them from. Safe to re-run: downloads are kept in .starter-photos and reused.
//
//   node node_modules/tsx/dist/cli.mjs scripts/starter-photos.ts          (local: .data/media)
//   node node_modules/tsx/dist/cli.mjs scripts/starter-photos.ts --prod   (live: the slate-media R2 bucket)
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { STARTER_PHOTOS, starterPhotoKey } from '../shared/utils/starterPhotos'

const prod = process.argv.includes('--prod')
const cache = '.starter-photos'
mkdirSync(cache, { recursive: true })

for (const p of STARTER_PHOTOS) {
    const file = join(cache, `${p.template}-${p.name}.jpg`)
    if (!existsSync(file)) {
        const side = p.width >= p.height ? 'w' : 'h'
        const res = await fetch(`https://images.pexels.com/photos/${p.pexelsId}/pexels-photo-${p.pexelsId}.jpeg?auto=compress&cs=tinysrgb&${side}=1600`)
        if (!res.ok || !res.headers.get('content-type')?.startsWith('image/jpeg')) throw new Error(`${p.template}/${p.name} (Pexels ${p.pexelsId}): ${res.status} ${res.headers.get('content-type')}`)
        writeFileSync(file, Buffer.from(await res.arrayBuffer()))
    }
    const dims = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file]).toString()
    const w = Number(/pixelWidth: (\d+)/.exec(dims)?.[1])
    const h = Number(/pixelHeight: (\d+)/.exec(dims)?.[1])
    if (Math.abs(w - p.width) > 2 || Math.abs(h - p.height) > 2) console.warn(`${p.template}/${p.name}: ${w}×${h}, the list says ${p.width}×${p.height}`)

    const key = starterPhotoKey(p)
    if (prod) {
        // Nitro's storage keeps "a/b" as "a:b" in R2, so files put there directly use the same name
        execFileSync('npx', ['wrangler', 'r2', 'object', 'put', `slate-media/${key.replace(/\//g, ':')}`, '--file', file, '--content-type', 'image/jpeg', '--remote'], { stdio: 'ignore', env: { ...process.env, CI: 'true' } })
    } else {
        const dest = join('.data/media', key)
        mkdirSync(dirname(dest), { recursive: true })
        writeFileSync(dest, readFileSync(file))
    }
    console.log(`${key} (${w}×${h}, ${(readFileSync(file).length / 1024).toFixed(0)} KB)`)
}
console.log(`${STARTER_PHOTOS.length} starting photos in ${prod ? 'R2 (live)' : '.data/media (local)'}`)
