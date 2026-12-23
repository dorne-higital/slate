import { describe, expect, it } from 'vitest'
import { cleanTheme } from '../../shared/utils/siteTheme'


describe('Centred rows footer', () => {
    it('keeps the style and safe badges, at most 8', () => {
        const t = cleanTheme({
            footerStyle: 'rows',
            footerBadges: [
                { image: '/media/s/a.png', name: 'British Cycling', url: 'https://www.britishcycling.org.uk/' },
                { image: 'javascript:alert(1)', name: 'Bad', url: '' },
                { image: 'https://cdn.example.com/b.png', name: 'Cycling UK', url: 'javascript:alert(1)' },
                ...Array.from({ length: 10 }, (_, i) => ({ image: `/media/s/${i}.png`, name: `${i}`, url: '' }))
            ]
        })
        expect(t.footerStyle).toBe('rows')
        expect(t.footerBadges).toHaveLength(8)
        expect(t.footerBadges![0]).toEqual({ image: '/media/s/a.png', name: 'British Cycling', url: 'https://www.britishcycling.org.uk/' })
        expect(t.footerBadges!.some(b => b.image.includes('javascript'))).toBe(false)
        expect(t.footerBadges![1]!.url).not.toContain('javascript')
    })
})
