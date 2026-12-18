import { describe, expect, it } from 'vitest'
import { buttonColours, cleanTheme, DEFAULT_THEME, contrastRatio, inkOn, primaryTextColour, readableOn, themeFontsHref, themeFontStack } from '../../shared/utils/siteTheme'
import { siteThemeVars } from '../../app/utils/siteThemeVars'
import { findGoogleFont, fontCss, googleFonts } from '../../shared/utils/fontCatalogue'
import type { SiteTheme } from '../../shared/types'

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

describe('Tea Break theme options', () => {
    it('keeps up to four valid tints, in capitals', () => {
        expect(cleanTheme({ tints: ['#9be7c4', 'red', 5, '#FFC9DD', '#FFE066', '#D9D2FF', '#000000'] }).tints).toEqual(['#9BE7C4', '#FFC9DD', '#FFE066', '#D9D2FF'])
        expect(cleanTheme({ tints: 'mint' })).not.toHaveProperty('tints')
    })
    it('keeps each new choice only as a known value', () => {
        const good = { onPrimary: 'dark', labelStyle: 'mono', titleSize: 'giant', headingSpacing: 'tight', highlight: 'marker', cardStyle: 'outlined', buttonBorder: 'ink', tilt: 'playful', width: 'wide', sectionSpace: 'roomy', headerColour: 'tint2', footerColour: 'tint1' }
        expect(cleanTheme(good)).toMatchObject(good)
        const bad = cleanTheme({ onPrimary: 'pink', labelStyle: 'loud', titleSize: 'massive', headingSpacing: 'squashed', highlight: 'neon', cardStyle: 'glass', buttonBorder: 'thick', tilt: 'wobbly', width: 'full', sectionSpace: 'huge', headerColour: 'tint5' })
        for (const key of Object.keys(good)) if (key !== 'footerColour') expect(bad).not.toHaveProperty(key)
    })
    it('keeps the highlighter colour only as a hex code', () => {
        expect(cleanTheme({ highlightColour: '#ffe066' }).highlightColour).toBe('#FFE066')
        expect(cleanTheme({ highlightColour: 'yellow' })).not.toHaveProperty('highlightColour')
    })
    it('treats the labels font like the other two', () => {
        expect(cleanTheme({ labelFont: 'JetBrains Mono', labelFontCss: 'JetBrains+Mono:wght@400;500', labelFontKind: 'm' })).toMatchObject({ labelFont: 'JetBrains Mono', labelFontCss: 'JetBrains+Mono:wght@400;500', labelFontKind: 'm' })
        expect(cleanTheme({ labelFont: "Mono'; }" })).not.toHaveProperty('labelFont')
    })
    it('picks the text on the main colour', () => {
        expect(primaryTextColour({ primary: '#FF5B1F', dark: '#16150F', onPrimary: 'dark' })).toBe('#16150F')
        expect(primaryTextColour({ primary: '#FF5B1F', onPrimary: 'light' })).toBe('#FFFFFF')
        expect(primaryTextColour({ primary: '#FF5B1F' })).toBe(readableOn('#FF5B1F'))
        expect(buttonColours({ primary: '#FF5B1F', dark: '#16150F', onPrimary: 'dark' }).mainText).toBe('#16150F')
    })
    it('names the tints as variables, with text that reads on each', () => {
        const v = siteThemeVars({ tints: ['#9BE7C4', '#FFC9DD'] })
        expect(v['--site-tint-1']).toBe('#9BE7C4')
        expect(v['--site-tint-1-text']).toBe(readableOn('#9BE7C4'))
        expect(v['--site-tint-2']).toBe('#FFC9DD')
        expect(v).not.toHaveProperty('--site-tint-3')
    })
    it('colours the highlighter: chosen colour, else the first tint, else the accent', () => {
        expect(siteThemeVars({ highlight: 'marker', accent: '#E8A33A' })['--site-mark']).toBe('#E8A33A')
        expect(siteThemeVars({ highlight: 'marker', tints: ['#9BE7C4'] })['--site-mark']).toBe('#9BE7C4')
        expect(siteThemeVars({ highlight: 'marker', tints: ['#9BE7C4'], highlightColour: '#FFE066' })['--site-mark']).toBe('#FFE066')
        expect(siteThemeVars({ highlightColour: '#FFE066' })).not.toHaveProperty('--site-mark')
    })
    it('switches shapes and layout on only when chosen', () => {
        expect(siteThemeVars({ cardStyle: 'outlined' })['--site-shadow']).toBe('none')
        expect(siteThemeVars({ buttonBorder: 'ink', dark: '#16150F' })['--btn-ring']).toBe('inset 0 0 0 2px #16150F')
        expect(siteThemeVars({ width: 'wide' })['--site-width']).toBe('1240px')
        expect(siteThemeVars({ sectionSpace: 'roomy' })['--site-pad']).toBe('96px')
        expect(siteThemeVars({ tilt: 'playful' })['--site-tilt']).toBe('1')
        expect(siteThemeVars({ titleSize: 'giant' })['--site-h1-size']).toBe('clamp(52px, 8vw, 100px)')
        expect(siteThemeVars({ headingSpacing: 'tight' })['--site-h1-leading']).toBe('.92')
        expect(siteThemeVars({ labelStyle: 'mono' })['--site-eb-open']).toBe("'[ '")
    })
    it('sizes labels, setting nothing for medium so labels stay as they were', () => {
        const size = (labelSize?: SiteTheme['labelSize'], labelStyle?: SiteTheme['labelStyle']) => siteThemeVars({ labelSize, labelStyle })['--site-label-size']
        expect(size()).toBeUndefined()
        expect(size('medium', 'mono')).toBeUndefined()
        expect(size('xsmall')).toBe('11px')
        expect(size('small', 'mono')).toBe('13px')
        expect(size('large')).toBe('20px')
        expect(size('xlarge', 'plain')).toBe('24px')
        expect(cleanTheme({ labelSize: 'huge' }).labelSize).toBeUndefined()
    })
    it('sets the marks around labels: auto gives brackets with code style only, a choice works with any style', () => {
        const marks = (labelMarks?: SiteTheme['labelMarks'], labelStyle: SiteTheme['labelStyle'] = 'mono') => {
            const v = siteThemeVars({ labelStyle, labelMarks })
            return [v['--site-eb-open'], v['--site-eb-close'], v['--site-eb-sep']]
        }
        expect(marks()).toEqual(["'[ '", "' ]'", "'— '"])
        expect(marks('none')).toEqual([undefined, undefined, "'— '"])
        expect(marks('slashes')).toEqual(["'// '", undefined, "'— '"])
        expect(marks('slash')).toEqual([undefined, undefined, "'/ '"])
        expect(marks('auto')).toEqual(["'[ '", "' ]'", "'— '"])
        // Auto leaves other label styles exactly as they were
        expect(marks(undefined, 'colour')).toEqual([undefined, undefined, undefined])
        expect(marks('auto', 'plain')).toEqual([undefined, undefined, undefined])
        expect(marks('slashes', 'colour')).toEqual(["'// '", undefined, "'— '"])
        // A labels font works with any style; code style without one stays monospace
        expect(siteThemeVars({ labelStyle: 'colour', labelFont: 'Inter' })['--site-eyebrow-font']).toBe('var(--site-label-font)')
        expect(siteThemeVars({ labelStyle: 'mono' })['--site-eyebrow-font']).toBe('ui-monospace, monospace')
        expect(siteThemeVars({ labelStyle: 'colour' })['--site-eyebrow-font']).toBeUndefined()
        expect(cleanTheme({ labelMarks: 'stars' }).labelMarks).toBeUndefined()
        expect(cleanTheme({ labelMarks: 'slash' }).labelMarks).toBe('slash')
    })
    it('gives tinted section colours, falling back to soft without a tint', () => {
        expect(siteThemeVars({ headerColour: 'tint1', tints: ['#9BE7C4'] })['--site-header-bg']).toBe('#9BE7C4')
        expect(siteThemeVars({ headerColour: 'tint3', soft: '#F4F5F7' })['--site-header-bg']).toBe('#F4F5F7')
    })
    it('loads the labels font only when one is set', () => {
        expect(themeFontsHref({ labelFont: 'JetBrains Mono', labelFontCss: 'JetBrains+Mono:wght@400;500' })).toContain('family=JetBrains+Mono:wght@400;500')
        expect(themeFontsHref({})).not.toContain('Mono')
    })
})

describe('Tea Break site frame options', () => {
    it('keeps the header strip words as short plain text', () => {
        const t = cleanTheme({ headerStrip: true, headerStripLeft: '  Warrington, UK\n', headerStripRight: 'x'.repeat(120), headerStripDot: 'yes' })
        expect(t.headerStrip).toBe(true)
        expect(t.headerStripLeft).toBe('Warrington, UK')
        expect(t.headerStripRight).toHaveLength(80)
        expect(t).not.toHaveProperty('headerStripDot')
    })
    it('keeps the header and menu choices only as known values', () => {
        expect(cleanTheme({ headerCurrent: 'marker', headerButton: 'dark', mobileMenu: 'tinted', closing: true })).toMatchObject({ headerCurrent: 'marker', headerButton: 'dark', mobileMenu: 'tinted', closing: true })
        const bad = cleanTheme({ headerCurrent: 'glow', headerButton: 'pink', mobileMenu: 'fancy', closing: 'on' })
        for (const k of ['headerCurrent', 'headerButton', 'mobileMenu', 'closing']) expect(bad).not.toHaveProperty(k)
        // Phone menu text size and how sub-pages show (old sites: medium, next level)
        expect(cleanTheme({ mobileMenuSize: 'large', mobileSubmenus: 'open' })).toMatchObject({ mobileMenuSize: 'large', mobileSubmenus: 'open' })
        const junk = cleanTheme({ mobileMenuSize: 'huge', mobileSubmenus: 'sideways' })
        expect(junk).not.toHaveProperty('mobileMenuSize')
        expect(junk).not.toHaveProperty('mobileSubmenus')
        expect(DEFAULT_THEME).toMatchObject({ mobileMenuSize: 'medium', mobileSubmenus: 'next', footerPhone: 'open' })
        // Footer on phones: everything showing, or collapsed into tap-to-open sections
        expect(cleanTheme({ footerPhone: 'collapsed' })).toMatchObject({ footerPhone: 'collapsed' })
        expect(cleanTheme({ footerPhone: 'folded' })).not.toHaveProperty('footerPhone')
        // Logo on phones: centred at the top of the footer (the default), or as on computers
        expect(DEFAULT_THEME.footerPhoneLogo).toBe('top')
        expect(cleanTheme({ footerPhoneLogo: 'same' })).toMatchObject({ footerPhoneLogo: 'same' })
        expect(cleanTheme({ footerPhoneLogo: 'big' })).not.toHaveProperty('footerPhoneLogo')
    })
})
