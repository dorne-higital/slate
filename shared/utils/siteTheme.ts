/** Fonts a site can choose, all from Google Fonts. `css` is the css2 `family=` value. */
export const SITE_FONTS = [
    { name: 'Schibsted Grotesk', css: 'Schibsted+Grotesk:wght@400;600;700;800', stack: '\'Schibsted Grotesk\', system-ui, sans-serif' },
    { name: 'Inter', css: 'Inter:wght@400;600;700;800', stack: 'Inter, system-ui, sans-serif' },
    { name: 'Baloo 2', css: 'Baloo+2:wght@500;600;700;800', stack: "'Baloo 2', system-ui, sans-serif" },
    { name: 'Quicksand', css: 'Quicksand:wght@400;500;600;700', stack: 'Quicksand, system-ui, sans-serif' },
    { name: 'Space Grotesk', css: 'Space+Grotesk:wght@400;500;600;700', stack: "'Space Grotesk', system-ui, sans-serif" },
    { name: 'Outfit', css: 'Outfit:wght@400;500;600;700;800', stack: 'Outfit, system-ui, sans-serif' },
    { name: 'Plus Jakarta Sans', css: 'Plus+Jakarta+Sans:wght@400;500;600;700;800', stack: "'Plus Jakarta Sans', system-ui, sans-serif" },
    { name: 'Instrument Serif', css: 'Instrument+Serif', stack: "'Instrument Serif', Georgia, serif" },
    { name: 'DM Sans', css: 'DM+Sans:wght@400;600;700;800', stack: '\'DM Sans\', system-ui, sans-serif' },
    { name: 'Manrope', css: 'Manrope:wght@400;600;700;800', stack: 'Manrope, system-ui, sans-serif' },
    { name: 'Fraunces', css: 'Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700', stack: 'Fraunces, Georgia, serif' },
    { name: 'Playfair Display', css: 'Playfair+Display:wght@500;600;700', stack: '\'Playfair Display\', Georgia, serif' },
    { name: 'Lora', css: 'Lora:wght@400;600;700', stack: 'Lora, Georgia, serif' },
    { name: 'Source Serif 4', css: 'Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700', stack: '\'Source Serif 4\', Georgia, serif' }
] as const

export const DEFAULT_THEME: Required<SiteTheme> = {
    primary: '#2E3445',
    dark: '#1D2230',
    soft: '#F4F5F7',
    text: '#464D5F',
    background: '#FFFFFF',
    accent: '#E8A33A',
    headingFont: 'Schibsted Grotesk',
    bodyFont: 'Schibsted Grotesk',
    headingFontCss: '',
    headingFontKind: '',
    bodyFontCss: '',
    bodyFontKind: '',
    corners: 'soft',
    cardCorners: 'normal',
    scheme: 'light',
    logo: '',
    logoOnDark: '',
    footerLogo: '',
    logoHeight: 36,
    favicon: '',
    titleSize: 'large',
    headingSize: 'medium',
    navSize: 'medium',
    headingCase: 'none',
    headingWeight: 'bold',
    labelStyle: 'colour',
    labelMarks: 'auto',
    labelSize: 'medium',
    navCase: 'none',
    buttonCase: 'none',
    buttonHover: 'darken',
    buttons: {},
    headerStyle: 'standard',
    headerLinks: 'plain',
    headerColour: 'page',
    headerSticky: false,
    headerGlass: false,
    headerLine: true,
    headerSocials: false,
    headerMode: 'normal',
    headerOverlayText: 'light',
    footerStyle: 'simple',
    footerColour: 'dark',
    footerDetails: false,
    footerBadges: [],
    tints: [],
    onPrimary: 'auto',
    labelFont: '',
    labelFontCss: '',
    labelFontKind: '',
    headingSpacing: 'normal',
    highlight: 'none',
    highlightColour: '',
    cardStyle: 'flat',
    buttonBorder: 'none',
    tilt: 'none',
    width: 'normal',
    sectionSpace: 'normal',
    headerStrip: false,
    headerStripLeft: '',
    headerStripRight: '',
    headerStripDot: false,
    headerStripDotColour: 'auto',
    headerCurrent: 'none',
    headerButton: 'main',
    mobileMenu: 'plain',
    mobileMenuSize: 'medium',
    mobileSubmenus: 'next',
    footerPhone: 'open',
    footerPhoneLogo: 'top',
    closing: false,
    projectHeader: 'classic',
    projectMore: false,
    projectAskLabel: '',
    projectAskUrl: ''
}

export const THEME_PRESETS: { name: string, theme: SiteTheme }[] = [
    { name: 'Slate', theme: { ...DEFAULT_THEME } },
    { name: 'Workshop green', theme: { primary: '#2F5D50', accent: '#C9794A', dark: '#23302C', soft: '#F1EDE4', text: '#4A544F', background: '#FFFFFF', headingFont: 'Fraunces', bodyFont: 'Schibsted Grotesk', corners: 'soft' } },
    { name: 'Harbour blue', theme: { primary: '#1F5FA8', accent: '#F07B5B', dark: '#14243A', soft: '#EEF3F9', text: '#3E4A5C', background: '#FFFFFF', headingFont: 'DM Sans', bodyFont: 'DM Sans', corners: 'round' } },
    { name: 'Terracotta', theme: { primary: '#B4532A', accent: '#8FA37E', dark: '#3A2219', soft: '#F8EFE8', text: '#5A4A42', background: '#FFFCFA', headingFont: 'Playfair Display', bodyFont: 'Lora', corners: 'square' } },
    { name: 'Clinic', theme: { primary: '#2A7D7B', accent: '#E6A38B', dark: '#173B3A', soft: '#EEF6F5', text: '#475957', background: '#FFFFFF', headingFont: 'Manrope', bodyFont: 'Inter', corners: 'round' } },
    // Warm paper, ink, an orange-red main colour with ink words on it, four pastel tints, mono labels and a highlighter
    { name: 'Tea Break', theme: { primary: '#FF5B1F', accent: '#FFE066', dark: '#16150F', soft: '#E9E4D6', text: '#16150F', background: '#F3F0E8', headingFont: 'Bricolage Grotesque', bodyFont: 'Instrument Sans', labelFont: 'JetBrains Mono', corners: 'round', tints: ['#9BE7C4', '#FFC9DD', '#D9D2FF', '#FFE066'], onPrimary: 'dark', labelStyle: 'mono', titleSize: 'giant', headingSpacing: 'tight', highlight: 'marker', highlightColour: '#FFE066', cardStyle: 'outlined', buttonBorder: 'ink', tilt: 'playful', width: 'wide', sectionSpace: 'roomy' } }
]

/** The look options added with Tea Break. Picking any preset resets these first, so one preset's extras don't stay behind. */
export const PRESET_RESET_KEYS = ['tints', 'onPrimary', 'labelFont', 'labelFontCss', 'labelFontKind', 'labelMarks', 'labelSize', 'headingSpacing', 'highlight', 'highlightColour', 'cardStyle', 'buttonBorder', 'tilt', 'width', 'sectionSpace'] as const

/** A preset applied over a theme: the Tea Break-era look options back to their defaults, then the preset's own values */
export function withPreset(theme: SiteTheme, preset: SiteTheme): SiteTheme {
    const reset = Object.fromEntries(PRESET_RESET_KEYS.map(k => [k, DEFAULT_THEME[k] ?? ''])) as SiteTheme
    return { ...theme, ...reset, ...preset }
}

const HEX = /^#[0-9a-f]{6}$/i

/** Keeps only valid values; anything else falls back to the default when rendered. */
export function cleanTheme(input: unknown): SiteTheme {
    const t = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    const out: SiteTheme = {}
    for (const key of ['primary', 'dark', 'soft', 'text', 'background', 'accent'] as const) {
        if (typeof t[key] === 'string' && HEX.test(t[key] as string)) out[key] = (t[key] as string).toUpperCase()
    }
    // Any Google Font name; the server checks it against the full list (resolveThemeFonts) when saving
    for (const key of FONT_KEYS) {
        if (typeof t[key] === 'string' && /^[A-Za-z0-9 ]{2,60}$/.test(t[key] as string)) out[key] = t[key] as string
        const css = t[`${key}Css`], kind = t[`${key}Kind`]
        if (typeof css === 'string' && /^[A-Za-z0-9+]{2,80}(:wght@[0-9;]{3,40})?$/.test(css)) out[`${key}Css`] = css
        if (typeof kind === 'string' && /^[srdhm]$/.test(kind)) out[`${key}Kind`] = kind
    }
    const pick = <K extends keyof SiteTheme>(key: K, allowed: readonly string[]) => {
        if (typeof t[key] === 'string' && allowed.includes(t[key] as string)) out[key] = t[key] as SiteTheme[K]
    }
    pick('corners', ['square', 'soft', 'round'])
    pick('cardCorners', ['normal', 'round'])
    pick('buttonHover', ['darken', 'lift', 'grow', 'none'])
    if (t.buttons && typeof t.buttons === 'object') {
        const b = t.buttons as Record<string, unknown>
        out.buttons = {}
        for (const key of BUTTON_COLOUR_KEYS) {
            if (typeof b[key] === 'string' && HEX.test(b[key] as string)) out.buttons[key] = (b[key] as string).toUpperCase()
        }
    }
    pick('headingWeight', ['bold', 'regular'])
    pick('labelStyle', ['colour', 'plain', 'mono'])
    pick('labelMarks', ['auto', 'brackets', 'none', 'slashes', 'slash'])
    pick('labelSize', ['xsmall', 'small', 'medium', 'large', 'xlarge'])
    pick('scheme', ['light', 'dark'])
    pick('titleSize', [...SIZES, 'giant'])
    pick('headingSize', SIZES)
    pick('navSize', ['small', 'medium', 'large'])
    for (const key of ['headingCase', 'navCase', 'buttonCase'] as const) pick(key, ['none', 'uppercase', 'capitalize'])
    pick('headerStyle', ['standard', 'centred', 'mega'])
    pick('headerLinks', ['plain', 'pill'])
    pick('headerMode', ['normal', 'overlay', 'hidden'])
    pick('headerOverlayText', ['light', 'dark'])
    pick('footerStyle', ['simple', 'columns', 'details', 'rows'])
    if (Array.isArray(t.footerBadges)) out.footerBadges = cleanFooterBadges(t.footerBadges)
    pick('headerColour', COLOUR_CHOICES)
    pick('footerColour', COLOUR_CHOICES)
    for (const key of ['headerSticky', 'headerGlass', 'headerLine', 'headerSocials', 'footerDetails', 'headerStrip', 'headerStripDot', 'closing', 'projectMore'] as const) if (typeof t[key] === 'boolean') out[key] = t[key] as boolean
    // Images: our own media addresses or https only (safeUrl also refuses javascript: etc.)
    for (const key of ['logo', 'logoOnDark', 'footerLogo', 'favicon'] as const) {
        if (typeof t[key] === 'string') {
            const v = safeUrl(String(t[key]).trim().slice(0, 1000))
            out[key] = v.startsWith('/media/') || v.startsWith('https://') ? v : ''
        }
    }
    if (Array.isArray(t.tints)) out.tints = t.tints.filter((c): c is string => typeof c === 'string' && HEX.test(c)).slice(0, 4).map(c => c.toUpperCase())
    if (typeof t.highlightColour === 'string' && HEX.test(t.highlightColour)) out.highlightColour = t.highlightColour.toUpperCase()
    pick('onPrimary', ['auto', 'dark', 'light'])
    pick('headingSpacing', ['normal', 'tight'])
    pick('highlight', ['none', 'marker'])
    pick('cardStyle', ['flat', 'outlined'])
    pick('buttonBorder', ['none', 'ink'])
    pick('tilt', ['none', 'playful'])
    pick('width', ['normal', 'wide'])
    pick('sectionSpace', ['normal', 'roomy'])
    pick('headerCurrent', ['none', 'marker'])
    pick('headerButton', ['main', 'dark'])
    pick('mobileMenu', ['plain', 'tinted'])
    pick('mobileMenuSize', ['small', 'medium', 'large'])
    pick('mobileSubmenus', ['next', 'open'])
    pick('footerPhone', ['open', 'collapsed'])
    pick('footerPhoneLogo', ['top', 'same'])
    pick('headerStripDotColour', ['auto', 'primary', 'accent', 'page'])
    pick('projectHeader', ['classic', 'strip'])
    if (typeof t.projectAskLabel === 'string') out.projectAskLabel = t.projectAskLabel.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 60)
    if (typeof t.projectAskUrl === 'string') out.projectAskUrl = safeUrl(t.projectAskUrl.trim().slice(0, 500))
    for (const key of ['headerStripLeft', 'headerStripRight'] as const) {
        if (typeof t[key] === 'string') out[key] = t[key].replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 80)
    }
    if (typeof t.logoHeight === 'number' && t.logoHeight >= 20 && t.logoHeight <= 96) out.logoHeight = Math.round(t.logoHeight)
    return out
}

const SIZES = ['small', 'medium', 'large', 'huge'] as const
const COLOUR_CHOICES = ['page', 'soft', 'dark', 'primary', 'accent', 'tint1', 'tint2', 'tint3', 'tint4'] as const
/** The theme's three fonts: headings, paragraphs and (optional) labels */
export const FONT_KEYS = ['headingFont', 'bodyFont', 'labelFont'] as const
export type FontKey = typeof FONT_KEYS[number]

/** Social links: each must be an https address. */
export function cleanSocials(input: unknown): SiteSocials {
    const t = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    const out: SiteSocials = {}
    for (const key of SOCIAL_NETWORKS) {
        const v = typeof t[key] === 'string' ? (t[key] as string).trim() : ''
        if (!v) continue
        const url = /^https?:\/\//i.test(v) ? v : `https://${v.replace(/^\/+/, '')}`
        if (/^https:\/\/[^\s/]+\.[^\s]+$/i.test(url.replace(/^http:/i, 'https:'))) out[key] = url.replace(/^http:/i, 'https:').slice(0, 300)
    }
    // App store links must point at the store itself
    const stores: Record<AppStore, RegExp> = { appStore: /^https:\/\/(apps|itunes)\.apple\.com\/\S+$/i, googlePlay: /^https:\/\/play\.google\.com\/\S+$/i }
    for (const key of APP_STORES) {
        const v = typeof t[key] === 'string' ? (t[key] as string).trim().replace(/^http:/i, 'https:') : ''
        const url = v && !/^https:\/\//i.test(v) ? `https://${v.replace(/^\/+/, '')}` : v
        if (url && stores[key].test(url)) out[key] = url.slice(0, 500)
    }
    return out
}

/** Relative luminance of a #RRGGBB colour (WCAG). */
function luminance(hex: string): number {
    const n = Number.parseInt(hex.slice(1), 16)
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
        const v = c / 255
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

/** WCAG contrast ratio between two #RRGGBB colours, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
    return (hi! + 0.05) / (lo! + 0.05)
}

/** Whether a header or footer colour is dark enough to need the light logo. Pale tints count as light. */
export function isDarkChoice(theme: SiteTheme | null | undefined, choice: ThemeColourChoice): boolean {
    const t = { ...DEFAULT_THEME, ...theme }
    if (choice === 'page' || choice === 'soft') return false
    if (choice.startsWith('tint')) {
        const tint = t.tints[Number(choice.slice(4)) - 1]
        return !!tint && readableOn(tint) === '#FFFFFF'
    }
    return true
}

/** The hex behind a header or footer colour choice. */
function choiceHex(t: Required<SiteTheme>, choice: ThemeColourChoice): string {
    if (choice.startsWith('tint')) return t.tints[Number(choice.slice(4)) - 1] ?? t.background
    return ({ page: t.background, soft: t.soft, dark: t.dark, primary: t.primary, accent: t.accent } as Record<string, string>)[choice] ?? t.background
}

/** The header strip's dot: the colour picked in Layout, or automatically the main colour, unless the header is (near enough) that colour, then the accent, or the page colour if the accent would vanish too. */
export function stripDotColour(theme: SiteTheme | null | undefined): 'primary' | 'accent' | 'page' {
    const t = { ...DEFAULT_THEME, ...theme }
    if (t.headerStripDotColour !== 'auto') return t.headerStripDotColour
    const bg = choiceHex(t, t.headerColour)
    if (contrastRatio(t.primary, bg) >= 1.5) return 'primary'
    return contrastRatio(t.accent, bg) >= 1.5 ? 'accent' : 'page'
}

/** Words on the main colour: worked out from it (auto), the Dark colour, or white. */
export function primaryTextColour(theme: SiteTheme | null | undefined): string {
    const t = { ...DEFAULT_THEME, ...theme }
    return t.onPrimary === 'dark' ? t.dark : t.onPrimary === 'light' ? '#FFFFFF' : readableOn(t.primary)
}

/** White or near-black, whichever reads better on the given background. */
export function readableOn(hex: string): string {
    return luminance(hex) > 0.4 ? '#1D2230' : '#FFFFFF'
}

/**
 * A colour used as small text on a light background, darkened only as far as it takes to read
 * at 4.5:1 (e.g. a coral label on a pale peach section). Unchanged if it already reads, or if the
 * background is dark.
 */
export function inkOn(colour: string, bg: string): string {
    if (luminance(bg) < 0.4 || contrastRatio(colour, bg) >= 4.5) return colour
    const n = Number.parseInt(colour.slice(1), 16)
    for (let k = 0.02; k <= 1; k += 0.02) {
        const out = `#${[16, 8, 0].map(s => Math.round(((n >> s) & 255) * (1 - k)).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
        if (contrastRatio(out, bg) >= 4.5) return out
    }
    return '#000000'
}

const FALLBACK: Record<string, string> = { s: 'system-ui, sans-serif', r: 'Georgia, serif', d: 'system-ui, sans-serif', h: 'cursive', m: 'ui-monospace, monospace' }

/** CSS font-family for a theme font, with a fallback that suits its kind. */
export function themeFontStack(theme: SiteTheme | null | undefined, key: FontKey): string {
    const t = { ...DEFAULT_THEME, ...theme }
    const curated = SITE_FONTS.find(f => f.name === t[key])
    if (!t[`${key}Css`] && curated) return curated.stack
    return `'${t[key]}', ${FALLBACK[t[`${key}Kind`] || 's']}`
}

/** The Google Fonts stylesheet URL for a theme's fonts. */
export function themeFontsHref(theme: SiteTheme | null | undefined): string {
    const t = { ...DEFAULT_THEME, ...theme }
    const css = (key: FontKey) => t[`${key}Css`] || SITE_FONTS.find(f => f.name === t[key])?.css
    // The labels font only when one is chosen, so sites without one load exactly the same stylesheet
    const families = [...new Set([css('headingFont'), css('bodyFont'), ...(t.labelFont ? [css('labelFont')] : [])])].filter(Boolean)
    return `https://fonts.googleapis.com/css2?${families.map(f => `family=${f}`).join('&')}&display=swap`
}

export const BUTTON_COLOUR_KEYS: readonly ButtonColourKey[] = [
    'mainBg', 'mainText', 'mainHoverBg', 'mainHoverText',
    'outlineText', 'outlineHoverBg', 'outlineHoverText',
    'lightBg', 'lightText', 'lightHoverBg', 'lightHoverText'
]

/** Blends two #RRGGBB colours: amount 0 = a, 1 = b. */
export function mixHex(a: string, b: string, amount: number): string {
    const pa = Number.parseInt(a.slice(1), 16)
    const pb = Number.parseInt(b.slice(1), 16)
    const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - amount) + ((pb >> shift) & 255) * amount)
    return `#${[16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
}

/**
 * Every button colour for a theme: the ones the owner chose, and the rest worked out from the theme colours
 * (main colour buttons darken a shade on hover; outline ones take a light tint; light ones go dark).
 */
export function buttonColours(theme: SiteTheme | null | undefined): Record<ButtonColourKey, string> {
    const t = { ...DEFAULT_THEME, ...theme }
    const darkScheme = t.scheme === 'dark'
    const bg = darkScheme ? t.dark : t.background
    const heading = darkScheme ? '#FFFFFF' : t.dark
    const darkSection = darkScheme ? mixHex(t.dark, '#000000', 0.35) : t.dark
    const mainText = primaryTextColour(t)
    const auto: Record<ButtonColourKey, string> = {
        mainBg: t.primary,
        mainText,
        mainHoverBg: mixHex(t.primary, '#000000', 0.14),
        mainHoverText: mainText,
        outlineText: heading,
        outlineHoverBg: mixHex(bg, heading, 0.1),
        outlineHoverText: heading,
        lightBg: mainText,
        lightText: t.primary,
        lightHoverBg: darkSection,
        lightHoverText: readableOn(darkSection)
    }
    const chosen = t.buttons ?? {}
    const pick = (key: ButtonColourKey) => (chosen[key] && HEX.test(chosen[key]!) ? chosen[key]!.toUpperCase() : undefined)
    for (const key of BUTTON_COLOUR_KEYS) auto[key] = pick(key) ?? auto[key]
    // Hover words follow the default words unless chosen, and an automatic main hover darkens the chosen background
    auto.mainHoverText = pick('mainHoverText') ?? auto.mainText
    auto.mainHoverBg = pick('mainHoverBg') ?? mixHex(auto.mainBg, '#000000', 0.14)
    auto.outlineHoverText = pick('outlineHoverText') ?? auto.outlineText
    auto.outlineHoverBg = pick('outlineHoverBg') ?? mixHex(bg, auto.outlineText, 0.1)
    auto.lightHoverText = pick('lightHoverText') ?? (pick('lightHoverBg') ? readableOn(auto.lightHoverBg) : auto.lightHoverText)
    return auto
}

/** Up to 8 footer badges: our own media or https images, a safe link, a short name (used as the picture's description) */
export function cleanFooterBadges(input: unknown[]): FooterBadge[] {
    const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, max) : '')
    return input.flatMap((raw) => {
        if (!raw || typeof raw !== 'object') return []
        const b = raw as Record<string, unknown>
        const image = safeUrl(text(b.image, 1000))
        if (!image.startsWith('/media/') && !image.startsWith('https://')) return []
        return [{ image, name: text(b.name, 80), url: safeUrl(text(b.url, 500)) }]
    }).slice(0, 8)
}
