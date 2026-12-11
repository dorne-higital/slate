const RADIUS = { square: '0px', soft: '6px', round: '999px' } as const

/** A site's theme as CSS variables. Shared by the public site, the editor canvas and the theme preview. */
export function siteThemeVars(theme: SiteTheme | null | undefined): Record<string, string> {
    const t = { ...DEFAULT_THEME, ...theme }
    const dark = t.scheme === 'dark'
    // Dark scheme: the Dark colour becomes the page, with light text; soft sections are a lighter tint of it
    const bg = dark ? t.dark : t.background
    const surface = dark ? mix(t.dark, '#FFFFFF', 0.07) : t.soft
    const heading = dark ? '#FFFFFF' : t.dark
    const text = dark ? '#D5D9E1' : t.text
    const sectionColour = (c: ThemeColourChoice) => ({ page: bg, soft: surface, dark: dark ? mix(t.dark, '#000000', 0.35) : t.dark, primary: t.primary, accent: t.accent })[c]
    const header = sectionColour(t.headerColour)
    const footer = sectionColour(t.footerColour)
    return {
        '--site-bg': bg,
        '--site-surface': surface,
        '--site-heading': heading,
        '--site-dark': dark ? mix(t.dark, '#000000', 0.35) : t.dark,
        '--site-on-dark': readableOn(dark ? mix(t.dark, '#000000', 0.35) : t.dark),
        '--site-text': text,
        '--site-muted': text,
        '--site-primary': t.primary,
        '--site-primary-text': readableOn(t.primary),
        // The main colour as small text (labels): darkened just enough to read on the page and on soft sections.
        // Pale main colours (which take dark button text) are left alone: darkening them changes the colour too much.
        '--site-primary-ink': readableOn(t.primary) === '#FFFFFF' ? inkOn(t.primary, bg) : t.primary,
        '--site-primary-ink-soft': readableOn(t.primary) === '#FFFFFF' ? inkOn(t.primary, surface) : t.primary,
        // The main colour as text on white (photo hero buttons): a light main colour would vanish, so it falls back to near-black
        '--site-primary-on-white': readableOn(t.primary) === '#FFFFFF' ? t.primary : '#1D2230',
        '--site-accent': t.accent,
        '--site-accent-text': readableOn(t.accent),
        // Untouched copies, so a coloured section can swap primary and its text colour without a loop
        '--theme-primary': t.primary,
        '--theme-primary-text': readableOn(t.primary),
        '--site-radius': RADIUS[t.corners],
        '--site-card-radius': t.corners === 'square' ? '0px' : t.cardCorners === 'round' ? '24px' : '8px',
        '--site-heading-font': themeFontStack(t, 'headingFont'),
        '--site-body-font': themeFontStack(t, 'bodyFont'),
        '--site-h1-size': TITLE[t.titleSize],
        '--site-h2-size': HEADING[t.headingSize],
        '--site-nav-size': NAV[t.navSize],
        '--site-heading-case': t.headingCase,
        '--site-heading-weight': t.headingWeight === 'regular' ? '400' : '800',
        // Bold headings sit tighter; regular ones keep the font's own spacing
        // Plain labels take the colour of the text around them ("currentcolor" is kept as a word until used).
        // Coloured ones aren't set here, so coloured sections can still change --site-primary under them.
        ...(t.labelStyle === 'plain' ? { '--site-eyebrow-colour': 'currentcolor', '--site-eyebrow-weight': '500', '--site-eyebrow-size': '13px' } : {}),
        '--site-heading-tracking': t.headingWeight === 'regular' ? '0em' : '-.03em',
        '--site-nav-case': t.navCase,
        '--site-button-case': t.buttonCase,
        // Button hover (blocks.css): a darker shade laid over the button's own colour, and an optional lift or grow
        ...BUTTON_HOVER[t.buttonHover],
        '--site-header-bg': header,
        '--site-header-text': t.headerColour === 'page' || t.headerColour === 'soft' ? heading : readableOn(header),
        '--site-footer-bg': footer,
        '--site-footer-text': t.footerColour === 'page' || t.footerColour === 'soft' ? text : readableOn(footer),
        '--site-logo-height': `${t.logoHeight}px`
    }
}

const TITLE: Record<ThemeSize, string> = { small: 'clamp(32px, 4.5vw, 44px)', medium: 'clamp(36px, 5.2vw, 54px)', large: 'clamp(40px, 6vw, 64px)', huge: 'clamp(44px, 7.5vw, 84px)' }
const HEADING: Record<ThemeSize, string> = { small: 'clamp(24px, 3vw, 30px)', medium: 'clamp(28px, 4vw, 40px)', large: 'clamp(30px, 4.6vw, 48px)', huge: 'clamp(34px, 5.4vw, 58px)' }
const NAV = { small: '14px', medium: '15px', large: '17px' } as const
const NO_SHADOW = '0 0 #0000'
const BUTTON_HOVER: Record<NonNullable<SiteTheme['buttonHover']>, Record<string, string>> = {
    darken: { '--btn-hover-shade': 'rgb(0 0 0 / 14%)', '--btn-hover-move': 'none', '--btn-hover-shadow': NO_SHADOW },
    lift: { '--btn-hover-shade': 'rgb(0 0 0 / 10%)', '--btn-hover-move': 'translateY(-2px)', '--btn-hover-shadow': '0 10px 22px -8px rgb(0 0 0 / 40%)' },
    grow: { '--btn-hover-shade': 'rgb(0 0 0 / 10%)', '--btn-hover-move': 'scale(1.04)', '--btn-hover-shadow': NO_SHADOW },
    none: { '--btn-hover-shade': 'transparent', '--btn-hover-move': 'none', '--btn-hover-shadow': NO_SHADOW }
}

/** Blends two hex colours: amount 0 = a, 1 = b. */
function mix(a: string, b: string, amount: number) {
    const pa = Number.parseInt(a.slice(1), 16)
    const pb = Number.parseInt(b.slice(1), 16)
    const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - amount) + ((pb >> shift) & 255) * amount)
    return `#${[16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
}

/** Splits text on blank lines into paragraphs. Blocks render text as plain paragraphs, never as HTML. */
export function paragraphs(text: unknown): string[] {
    return typeof text === 'string' ? text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean) : []
}
