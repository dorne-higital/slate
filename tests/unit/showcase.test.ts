import { describe, expect, it } from 'vitest'
import { cleanShowcase, SHOWCASE_MAX } from '../../shared/utils/showcase'

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
const entry = (n: number, more = {}) => ({ siteId: id(n), kind: 'Café', blurb: 'Warm and relaxed', image: 'https://example.com/a.jpg', ...more })

describe('cleanShowcase', () => {
    it('keeps good entries in order', () => {
        expect(cleanShowcase([entry(1), entry(2)]).map(e => e.siteId)).toEqual([id(1), id(2)])
    })
    it('drops entries without a real site id, and repeats', () => {
        expect(cleanShowcase([entry(1), { ...entry(2), siteId: 'nope' }, entry(1)]).map(e => e.siteId)).toEqual([id(1)])
    })
    it('trims words to their limits', () => {
        const [e] = cleanShowcase([entry(1, { kind: `  ${'k'.repeat(80)} `, blurb: 'b'.repeat(300) })])
        expect(e!.kind.length).toBe(40)
        expect(e!.blurb.length).toBe(140)
    })
    it('only takes web or site-relative pictures', () => {
        expect(cleanShowcase([entry(1, { image: 'javascript:alert(1)' })])[0]!.image).toBe('')
        expect(cleanShowcase([entry(1, { image: '/media/x.jpg' })])[0]!.image).toBe('/media/x.jpg')
    })
    it(`keeps at most ${SHOWCASE_MAX}`, () => {
        expect(cleanShowcase(Array.from({ length: 9 }, (_, i) => entry(i))).length).toBe(SHOWCASE_MAX)
    })
    it('treats anything that isn’t a list as empty', () => {
        expect(cleanShowcase(null)).toEqual([])
        expect(cleanShowcase({ siteId: id(1) })).toEqual([])
    })
    it('keeps the wide flag only when it is exactly true', () => {
        const [a, b, c] = cleanShowcase([entry(1, { wide: true }), entry(2, { wide: 'yes' }), entry(3)])
        expect(a!.wide).toBe(true)
        expect(b).not.toHaveProperty('wide')
        expect(c).not.toHaveProperty('wide')
    })
})
