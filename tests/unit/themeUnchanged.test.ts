import { describe, expect, it } from 'vitest'
import { DEFAULT_THEME, THEME_PRESETS, themeFontsHref } from '../../shared/utils/siteTheme'
import { siteThemeVars } from '../../app/utils/siteThemeVars'

// Existing sites must look exactly as they did before new theme options were added: an option left at its
// default adds no CSS variable and changes none. These snapshots were taken before the Tea Break options.
const OLD_THEMES: Record<string, object> = {
    'default': DEFAULT_THEME,
    'old keys only': { primary: '#FF5B1F', labelStyle: 'plain', corners: 'round', cardCorners: 'round', scheme: 'light', headerColour: 'dark' },
    'dark scheme': { primary: '#C8F45A', dark: '#0A0B0D', scheme: 'dark', titleSize: 'huge', headingWeight: 'regular' },
    'custom buttons': { buttons: { mainBg: '#16150F', mainHoverBg: '#FF5B1F', lightBg: '#FFFFFF' }, buttonHover: 'lift' },
    ...Object.fromEntries(THEME_PRESETS.filter(p => p.name !== 'Tea Break').map(p => [`preset ${p.name}`, p.theme]))
}

describe('themes saved before the Tea Break options', () => {
    for (const [name, theme] of Object.entries(OLD_THEMES)) {
        it(`gives the same CSS variables and fonts as before: ${name}`, () => {
            expect(siteThemeVars(theme)).toMatchSnapshot()
            expect(themeFontsHref(theme)).toMatchSnapshot()
        })
    }
})
