import { describe, expect, it } from 'vitest'
import { cleanSiteSeo, fullTitle } from '../../shared/utils/seo'

describe('page titles', () => {
    it('adds the site’s ending after one separator', () => {
        expect(fullTitle({ title: 'Classes', path: '/classes' }, 'Larchmere')).toBe('Classes | Larchmere')
        expect(fullTitle({ title: 'Classes', path: '/classes' }, 'Larchmere', { titleSuffix: 'Larchmere Physio' })).toBe('Classes | Larchmere Physio')
    })
    it('never doubles the separator when the ending was saved with one', () => {
        for (const suffix of [' | Larchmere Physio', '| Larchmere Physio', '- Larchmere Physio', ' – Larchmere Physio', '· Larchmere Physio']) {
            expect(fullTitle({ title: 'Classes', path: '/classes' }, 'Larchmere', { titleSuffix: suffix }), suffix).toBe('Classes | Larchmere Physio')
            expect(fullTitle({ title: 'Home', path: '/' }, 'Larchmere', { titleSuffix: suffix }), suffix).toBe('Larchmere Physio')
        }
    })
    it('saves the ending without a leading separator', () => {
        expect(cleanSiteSeo({ titleSuffix: ' | Hearth & Crumb' }).titleSuffix).toBe('Hearth & Crumb')
        expect(cleanSiteSeo({ titleSuffix: '|' }).titleSuffix).toBeUndefined()
    })
})
