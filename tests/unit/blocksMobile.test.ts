import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Phones can be 320px wide, leaving ~272px for content. A grid column with a fixed minimum wider than
// that pushes cards off the screen, so minimums must be written minmax(min(300px, 100%), 1fr).
const files = [
    ...readdirSync('app/components/blocks').map(f => `app/components/blocks/${f}`),
    'app/assets/css/blocks.css'
]

describe('blocks on phones', () => {
    it('never force a grid column wider than a small phone', () => {
        const bad = files.flatMap(f => [...readFileSync(f, 'utf8').matchAll(/minmax\((\d+)px/g)]
            .filter(m => Number(m[1]) > 240)
            .map(m => `${f}: ${m[0]}`))
        expect(bad).toEqual([])
    })

    it('use less space between sections on phones', () => {
        const css = readFileSync('app/assets/css/blocks.css', 'utf8')
        expect(css).toMatch(/@container site \(max-width: 600px\) \{[^}]*\.sec \{ --blk-pad: (\d+px|var\(--site-pad-phone, \d+px\))/)
    })
})
