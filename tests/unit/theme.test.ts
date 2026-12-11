import { describe, expect, it } from 'vitest'
import { buttonColours, cleanTheme, contrastRatio, inkOn, themeFontsHref, themeFontStack } from '../../shared/utils/siteTheme'
import { findGoogleFont, fontCss, googleFonts } from '../../shared/utils/fontCatalogue'

describe('cleanTheme', () => {
    it('keeps valid colours and drops anything else', () => {
        const t = cleanTheme({ primary: '#e63946', dark: 'red', text: '#12345', background: 'url(x)' })
        expect(t.primary).toBe('#E63946')
        expect(t).not.toHaveProperty('dark')
        expect(t).not.toHaveProperty('text')
        expect(t).not.toHaveProperty('background')
    })
    it('keeps the card corners and menu link pill only as known values', () => {
        expect(cleanTheme({ cardCorners: 'round', headerLinks: 'pill' })).toMatchObject({ cardCorners: 'round', headerLinks: 'pill' })
        expect(cleanTheme({ cardCorners: 'huge', headerLinks: 'blob' })).not.toHaveProperty('cardCorners')
        expect(cleanTheme({ headerLinks: 'blob' })).not.toHaveProperty('headerLinks')
    })
    it('keeps the button hover only as a known style', () => {
        expect(cleanTheme({ buttonHover: 'lift' }).buttonHover).toBe('lift')
        expect(cleanTheme({ buttonHover: 'spin' })).not.toHaveProperty('buttonHover')
    })
    it('keeps the header line switch only as true or false', () => {
        expect(cleanTheme({ headerLine: false }).headerLine).toBe(false)
        expect(cleanTheme({ headerLine: 'no' }).headerLine).toBeUndefined()
    })

    it('only keeps font names and stylesheet values that can’t break out of a URL or CSS', () => {
        const t = cleanTheme({ headingFont: "Inter'; }", headingFontCss: 'x&family=Evil', bodyFont: 'DM Sans', bodyFontCss: 'DM+Sans:wght@400;700', bodyFontKind: 's' })
        expect(t).not.toHaveProperty('headingFont')
        expect(t).not.toHaveProperty('headingFontCss')
        expect(t.bodyFont).toBe('DM Sans')
        expect(t.bodyFontCss).toBe('DM+Sans:wght@400;700')
    })
})

describe('fonts', () => {
    it('has the Google Fonts list, most popular first', () => {
        expect(googleFonts().length).toBeGreaterThan(1000)
        expect(googleFonts()[0]!.name).toBe('Roboto')
        expect(findGoogleFont('Not A Font')).toBeUndefined()
    })
    it('asks Google only for weights a font has', () => {
        expect(fontCss(findGoogleFont('Pacifico')!)).toBe('Pacifico')
        expect(fontCss(findGoogleFont('Baloo 2')!)).toBe('Baloo+2:wght@400;500;600;700;800')
        expect(fontCss(findGoogleFont('Quicksand')!)).toBe('Quicksand:wght@400;500;600;700')
    })
    it('builds the stylesheet link and font stack from the saved theme', () => {
        const theme = { headingFont: 'Pacifico', headingFontCss: 'Pacifico', headingFontKind: 'h', bodyFont: 'Inter' }
        expect(themeFontsHref(theme)).toContain('family=Pacifico')
        expect(themeFontsHref(theme)).toContain('family=Inter')
        expect(themeFontStack(theme, 'headingFont')).toBe("'Pacifico', cursive")
    })
})

describe('app store links', () => {
    it('keeps real App Store and Google Play pages only', async () => {
        const { cleanSocials } = await import('../../shared/utils/siteTheme')
        expect(cleanSocials({ appStore: 'apps.apple.com/gb/app/dobie-dash/id123', googlePlay: 'https://play.google.com/store/apps/details?id=co.dobie' }))
            .toEqual({ appStore: 'https://apps.apple.com/gb/app/dobie-dash/id123', googlePlay: 'https://play.google.com/store/apps/details?id=co.dobie' })
        expect(cleanSocials({ appStore: 'https://evil.example/apps.apple.com', googlePlay: 'javascript:alert(1)' })).toEqual({})
    })
})

describe('label colours', () => {
    it('measures contrast like WCAG', () => {
        expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 0)
        expect(contrastRatio('#D43C28', '#FFFFFF')).toBeCloseTo(4.69, 1)
    })
    it('darkens a colour only as far as it takes to read at 4.5:1', () => {
        // Coral on white already reads; on a pale peach section it needs a touch darker
        expect(inkOn('#D43C28', '#FFFFFF')).toBe('#D43C28')
        const ink = inkOn('#D43C28', '#FFF1EC')
        expect(ink).not.toBe('#D43C28')
        expect(contrastRatio(ink, '#FFF1EC')).toBeGreaterThanOrEqual(4.5)
        expect(contrastRatio(ink, '#FFF1EC')).toBeLessThan(5)
    })
    it('leaves colours on dark backgrounds alone', () => {
        expect(inkOn('#D43C28', '#1B1F3B')).toBe('#D43C28')
    })
})

describe('button colours', () => {
    const theme = { primary: '#D43C28', dark: '#1B1F3B', background: '#FFFFFF' }
    it('keeps only known button colours that are real colour codes', () => {
        expect(cleanTheme({ buttons: { mainBg: '#abcdef', mainText: 'red', evil: '#000000' } }).buttons).toEqual({ mainBg: '#ABCDEF' })
    })
    it('works out every colour left on automatic from the theme', () => {
        const b = buttonColours(theme)
        expect(b.mainBg).toBe('#D43C28')
        expect(b.mainText).toBe('#FFFFFF')
        // Hover is a darker shade, so white words read at least as well as before
        expect(contrastRatio(b.mainHoverText, b.mainHoverBg)).toBeGreaterThan(contrastRatio(b.mainText, b.mainBg))
        expect(b.outlineText).toBe('#1B1F3B')
        expect(b.lightHoverBg).toBe('#1B1F3B')
    })
    it('uses the colours the owner chose', () => {
        const b = buttonColours({ ...theme, buttons: { mainHoverBg: '#1b1f3b', lightText: '#000000' } })
        expect(b.mainHoverBg).toBe('#1B1F3B')
        expect(b.lightText).toBe('#000000')
        expect(b.mainBg).toBe('#D43C28')
    })
    it('lets hover follow the chosen default colours unless hover has its own', () => {
        const b = buttonColours({ ...theme, buttons: { mainBg: '#2A7D7B', mainText: '#111111' } })
        expect(b.mainHoverText).toBe('#111111')
        expect(b.mainHoverBg).not.toBe('#2A7D7B')
        expect(contrastRatio(b.mainHoverBg, '#000000')).toBeLessThan(contrastRatio('#2A7D7B', '#000000'))
    })
})
