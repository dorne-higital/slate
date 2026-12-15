import { describe, expect, it } from 'vitest'
import { SYSTEM_PAGES, isSystemPath } from '../../shared/utils/systemPages'

describe('closing section', () => {
    it('is a system page, so visitors can’t open it at its own address', () => {
        expect(isSystemPath('/_closing')).toBe(true)
    })
    it('is only made for sites that switch it on', () => {
        const closing = SYSTEM_PAGES.find(p => p.path === '/_closing')
        expect(closing?.optional).toBe(true)
        expect(SYSTEM_PAGES.filter(p => !p.optional).map(p => p.path)).toEqual(['/_404', '/_offline'])
    })
    it('starts as a dark split call to action', () => {
        const [cta] = SYSTEM_PAGES.find(p => p.path === '/_closing')!.blocks()
        expect(cta?.type).toBe('cta')
        expect(cta?.props.style).toBe('split')
    })
})
