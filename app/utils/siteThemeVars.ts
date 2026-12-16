const RADIUS = { square: '0px', soft: '6px', round: '999px' } as const

/** A site's theme as CSS variables. Shared by the public site, the editor canvas and the theme preview. */
/** The marks a theme's labels get: Auto means brackets with code style and none otherwise */
export function labelMarksFor(t: Pick<SiteTheme, 'labelMarks' | 'labelStyle'>): Exclude<SiteTheme['labelMarks'], 'auto' | undefined> | null {
    if (t.labelMarks && t.labelMarks !== 'auto') return t.labelMarks
    return t.labelStyle === 'mono' ? 'brackets' : null
}

// Labels: what goes before and after the words (or the number), and between the number and the words
const LABEL_MARKS: Record<Exclude<SiteTheme['labelMarks'], 'auto' | undefined>, Record<string, string>> = {
    brackets: { '--site-eb-open': "'[ '", '--site-eb-close': "' ]'", '--site-eb-sep': "'— '" },
    none: { '--site-eb-sep': "'— '" },
    slashes: { '--site-eb-open': "'// '", '--site-eb-sep': "'— '" },
    slash: { '--site-eb-sep': "'/ '" }
}

export function siteThemeVars(theme: SiteTheme | null | undefined): Record<string, string> {
    const t = { ...DEFAULT_THEME, ...theme }
    const dark = t.scheme === 'dark'
    // Dark scheme: the Dark colour becomes the page, with light text; soft sections are a lighter tint of it
    const bg = dark ? t.dark : t.background
    const surface = dark ? mix(t.dark, '#FFFFFF', 0.07) : t.soft
    const heading = dark ? '#FFFFFF' : t.dark
    const text = dark ? '#D5D9E1' : t.text
    const tint = (n: number) => t.tints[n] || surface
    const sectionColour = (c: ThemeColourChoice) => ({ page: bg, soft: surface, dark: dark ? mix(t.dark, '#000000', 0.35) : t.dark, primary: t.primary, accent: t.accent, tint1: tint(0), tint2: tint(1), tint3: tint(2), tint4: tint(3) })[c]
    // Words on a header or footer colour: the usual heading or text colour on page and soft (and on pale tints),
    // otherwise whatever reads on that colour
    const wordsOn = (c: ThemeColourChoice, colour: string, usual: string) => {
        if (c === 'page' || c === 'soft') return usual
        return c.startsWith('tint') && readableOn(colour) !== '#FFFFFF' ? usual : readableOn(colour)
    }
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
        '--site-primary-text': primaryTextColour(t),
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
        '--theme-primary-text': primaryTextColour(t),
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
        // Buttons (blocks.css): colours for each kind and state, and how they move under the pointer
        ...buttonVars(t),
        ...BUTTON_MOVE[t.buttonHover],
        '--site-header-bg': header,
        '--site-header-text': wordsOn(t.headerColour, header, heading),
        '--site-footer-bg': footer,
        '--site-footer-text': wordsOn(t.footerColour, footer, text),
        '--site-logo-height': `${t.logoHeight}px`,
        ...teaBreakVars(t, { heading, text }),
        ...labelSizeVars(t)
    }
}

// Label size: medium sets nothing, so labels stay as they've always been (17px in blocks)
const LABEL_SIZE: Record<string, string> = { xsmall: '11px', small: '13px', large: '20px', xlarge: '24px' }
function labelSizeVars(t: Required<SiteTheme>): Record<string, string> {
    const size = LABEL_SIZE[t.labelSize]
    return size ? { '--site-label-size': size } : {}
}

/**
 * Variables for the options added for Tea Break. Each one is only set when its option is chosen, and every CSS rule
 * that reads one falls back to the old value, so a site that never picks them looks exactly as before.
 */
function teaBreakVars(t: Required<SiteTheme>, c: { heading: string, text: string }): Record<string, string> {
    const v: Record<string, string> = {}
    t.tints.forEach((tint, i) => {
        const n = i + 1
        const onTint = readableOn(tint)
        v[`--site-tint-${n}`] = tint
        v[`--site-tint-${n}-text`] = onTint
        // Words on a tinted section: the usual colours on a pale tint, white on a dark one
        const pale = onTint !== '#FFFFFF'
        v[`--site-tint-${n}-heading`] = pale ? c.heading : onTint
        v[`--site-tint-${n}-body`] = pale ? c.text : onTint
        v[`--site-tint-${n}-muted`] = pale ? c.text : onTint
    })
    if (t.labelFont) v['--site-label-font'] = themeFontStack(t, 'labelFont')
    if (t.labelStyle === 'mono') {
        Object.assign(v, {
            '--site-eyebrow-font': 'ui-monospace, monospace',
            '--site-eyebrow-colour': 'currentcolor',
            '--site-eyebrow-weight': '400',
            '--site-eyebrow-size': '13px',
            '--site-eyebrow-tracking': '.06em'
        })
    }
    // A labels font and marks work with any label style
    if (t.labelFont) v['--site-eyebrow-font'] = 'var(--site-label-font)'
    const marks = labelMarksFor(t)
    if (marks) Object.assign(v, LABEL_MARKS[marks])
    if (t.headingSpacing === 'tight') Object.assign(v, { '--site-h1-leading': '.92', '--site-h2-leading': '.95', '--site-h1-tracking': '-.045em', '--site-heading-tracking': '-.04em' })
    if (t.highlight === 'marker') {
        const mark = t.highlightColour || t.tints[0] || t.accent
        Object.assign(v, {
            '--site-mark': mark,
            '--site-mark-ink': readableOn(mark),
            // On dark sections the marker takes the main colour
            '--site-mark-dark': t.primary,
            '--site-mark-dark-ink': primaryTextColour(t),
            '--site-mark-pad': '.08em',
            '--site-mark-open': "''",
            '--site-mark-close': "''"
        })
        // Tints a section can pick for its highlighter (Section › Highlighter colour)
        t.tints.forEach((tint, i) => (v[`--site-mark-t${i + 1}`] = tint))
    }
    if (t.cardStyle === 'outlined') Object.assign(v, { '--site-card-border': `2px solid ${c.heading}`, '--site-card-ring': `inset 0 0 0 2px ${c.heading}`, '--site-shadow': 'none', '--site-hover-move': 'none', '--site-hover-filter': 'brightness(.95)', '--site-panel-radius': 'calc(var(--site-card-radius) + 8px)', '--site-panel-btn-border': c.heading, '--site-panel-tap': '44px' })
    if (t.buttonBorder === 'ink') v['--btn-ring'] = `inset 0 0 0 2px ${c.heading}`
    if (t.tilt === 'playful') v['--site-tilt'] = '1'
    if (t.width === 'wide') Object.assign(v, { '--site-width': '1240px', '--site-gutter': '40px', '--site-gutter-phone': '18px' })
    if (t.sectionSpace === 'roomy') Object.assign(v, { '--site-pad': '96px', '--site-pad-phone': '48px' })
    return v
}

const TITLE: Record<ThemeSize | 'giant', string> = { giant: 'clamp(52px, 8vw, 100px)',  small: 'clamp(32px, 4.5vw, 44px)', medium: 'clamp(36px, 5.2vw, 54px)', large: 'clamp(40px, 6vw, 64px)', huge: 'clamp(44px, 7.5vw, 84px)' }
const HEADING: Record<ThemeSize, string> = { small: 'clamp(24px, 3vw, 30px)', medium: 'clamp(28px, 4vw, 40px)', large: 'clamp(30px, 4.6vw, 48px)', huge: 'clamp(34px, 5.4vw, 58px)' }
const NAV = { small: '14px', medium: '15px', large: '17px' } as const
const NO_SHADOW = '0 0 #0000'
export const BUTTON_MOVE: Record<NonNullable<SiteTheme['buttonHover']>, { '--btn-hover-move': string, '--btn-hover-shadow': string }> = {
    darken: { '--btn-hover-move': 'none', '--btn-hover-shadow': NO_SHADOW },
    lift: { '--btn-hover-move': 'translateY(-2px)', '--btn-hover-shadow': '0 10px 22px -8px rgb(0 0 0 / 40%)' },
    grow: { '--btn-hover-move': 'scale(1.04)', '--btn-hover-shadow': NO_SHADOW },
    none: { '--btn-hover-move': 'none', '--btn-hover-shadow': NO_SHADOW }
}

/**
 * The button colours as variables. Buttons on dark or coloured backgrounds only get variables for colours the owner
 * chose: otherwise blocks.css picks what reads on each background (a dark section and a main colour one differ).
 */
function buttonVars(t: SiteTheme): Record<string, string> {
    const b = buttonColours(t)
    const chosen = t.buttons ?? {}
    const light = { lightBg: '--btn-light-bg', lightText: '--btn-light-text', lightHoverBg: '--btn-light-hover-bg', lightHoverText: '--btn-light-hover-text' } as const
    return {
        '--btn-bg': b.mainBg, '--btn-text': b.mainText, '--btn-hover-bg': b.mainHoverBg, '--btn-hover-text': b.mainHoverText,
        '--btn-outline': b.outlineText, '--btn-outline-hover-bg': b.outlineHoverBg, '--btn-outline-hover-text': b.outlineHoverText,
        ...Object.fromEntries(Object.entries(light).filter(([key]) => chosen[key as keyof typeof light]).map(([key, name]) => [name, b[key as keyof typeof light]]))
    }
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
