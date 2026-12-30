<script setup lang="ts">
definePageMeta({ layout: 'cms', middleware: 'auth' })
const route = useRoute()
const siteId = String(route.params.siteId)
const fetcher = useRequestFetch()

const [{ data: site, refresh: refreshSite }, { data: menus }] = await Promise.all([
    useAsyncData(`site-${siteId}`, () => fetcher(`/api/sites/${siteId}`)),
    useAsyncData(`menus-${siteId}`, () => fetcher(`/api/sites/${siteId}/menus`))
])

const saved = ref<Required<SiteTheme>>({ ...DEFAULT_THEME, ...(site.value?.theme as SiteTheme) })
const theme = ref<Required<SiteTheme>>({ ...saved.value })
const dirty = computed(() => JSON.stringify(theme.value) !== JSON.stringify(saved.value))
const status = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')

useHead(() => ({
    title: 'Theme · Slate',
    link: [{ rel: 'stylesheet', href: themeFontsHref(theme.value) }]
}))

const colours: { key: 'primary' | 'dark' | 'soft' | 'text' | 'background' | 'accent', name: string, help: string }[] = [
    { key: 'primary', name: 'Main', help: 'Buttons, links and highlights' },
    { key: 'accent', name: 'Accent', help: 'Small touches: underlines, labels' },
    { key: 'dark', name: 'Dark', help: 'Headings and dark sections' },
    { key: 'soft', name: 'Soft', help: 'Light section backgrounds' },
    { key: 'text', name: 'Text', help: 'Paragraphs' },
    { key: 'background', name: 'Page', help: 'Main background' }
]
// How buttons move under the pointer ('darken' is the stored value for no movement); colours are set per state below it
const hovers = [
    { key: 'darken', label: 'Change colour only' },
    { key: 'lift', label: 'Also lift' },
    { key: 'grow', label: 'Also grow' }
] as const
const corners = [
    { key: 'square', label: 'Square' },
    { key: 'soft', label: 'Slightly rounded' },
    { key: 'round', label: 'Round' }
] as const

// Presets change colours, fonts and corners only; logo, sizes and layout stay as they are
function applyPreset(preset: SiteTheme) {
    theme.value = withPreset(theme.value, preset) as typeof theme.value
    for (const key of FONT_KEYS) {
        const f = findGoogleFont(theme.value[key])
        if (f) setFont(key, f)
    }
}
const sizes = [{ key: 'small', label: 'Small' }, { key: 'medium', label: 'Medium' }, { key: 'large', label: 'Large' }, { key: 'huge', label: 'Huge' }] as const
const titleSizes = [...sizes, { key: 'giant', label: 'Giant' }] as const
const labelMarks = [{ key: 'brackets', label: '[ 01 ] — Label' }, { key: 'none', label: '01 — Label' }, { key: 'slashes', label: '// 01 — Label' }, { key: 'slash', label: '01 / Label' }] as const
const labelSizes = [{ key: 'xsmall', label: 'Extra small' }, { key: 'small', label: 'Small' }, { key: 'medium', label: 'Medium' }, { key: 'large', label: 'Large' }, { key: 'xlarge', label: 'Extra large' }] as const
// Auto shows as whichever marks it gives: brackets with code style, none otherwise
const shownMarks = computed(() => labelMarksFor(theme.value) ?? 'none')
const labelStyles = [{ key: 'colour', label: 'Bold, main colour' }, { key: 'plain', label: 'Plain' }, { key: 'mono', label: 'Code style' }] as const

// Simple two- or three-way choices, grouped by the panel they sit in
type Choice = { key: 'onPrimary' | 'headingSpacing' | 'cardStyle' | 'tilt' | 'buttonBorder' | 'width' | 'sectionSpace', label: string, help?: string, options: readonly (readonly [string, string])[] }
const choices: Record<'colours' | 'shapes' | 'buttons' | 'layout', Choice[]> = {
    colours: [
        { key: 'onPrimary', label: 'Words on the main colour', help: 'Automatic picks whichever reads better. Choose Dark for bright colours like orange or yellow.', options: [['auto', 'Automatic'], ['dark', 'Dark'], ['light', 'White']] }
    ],
    shapes: [
        { key: 'headingSpacing', label: 'Heading spacing', help: 'Tight sets lines and letters of big headings close together, like a poster.', options: [['normal', 'Normal'], ['tight', 'Tight']] },
        { key: 'cardStyle', label: 'Cards', help: 'Outlined cards have a dark outline and no shadows.', options: [['flat', 'Soft shadows'], ['outlined', 'Outlined']] },
        { key: 'tilt', label: 'Stickers and quote cards', help: 'Playful tilts them a little on bigger screens. Phones and people who turn off motion see them straight.', options: [['none', 'Straight'], ['playful', 'Playful']] }
    ],
    buttons: [
        { key: 'buttonBorder', label: 'Button outline', options: [['none', 'None'], ['ink', 'Dark outline']] }
    ],
    layout: [
        { key: 'width', label: 'Page width', help: 'Wide gives pages more room on big screens.', options: [['normal', 'Normal'], ['wide', 'Wide']] },
        { key: 'sectionSpace', label: 'Space between sections', help: 'Sections can still set their own space.', options: [['normal', 'Normal'], ['roomy', 'More']] }
    ]
}
function setChoice(key: Choice['key'], value: string) {
    (theme.value as Record<string, unknown>)[key] = value
}

// Extra colours (tints). Always replaced as a new list, so the saved copy stays as it was until Save.
function setTint(i: number, value: string) {
    const v = value.trim().startsWith('#') ? value.trim() : `#${value.trim()}`
    if (/^#[0-9a-f]{6}$/i.test(v)) theme.value.tints = theme.value.tints.map((t, j) => (j === i ? v.toUpperCase() : t))
}
const TINT_STARTERS = ['#9BE7C4', '#FFC9DD', '#FFE066', '#D9D2FF']
function addTint() {
    if (theme.value.tints.length < 4) theme.value.tints = [...theme.value.tints, TINT_STARTERS.find(c => !theme.value.tints.includes(c)) ?? '#F4F5F7']
}
function removeTint(i: number) {
    theme.value.tints = theme.value.tints.filter((_, j) => j !== i)
}
function setHighlightColour(value: string) {
    const v = value.trim().startsWith('#') ? value.trim() : `#${value.trim()}`
    if (!value.trim()) theme.value.highlightColour = ''
    else if (/^#[0-9a-f]{6}$/i.test(v)) theme.value.highlightColour = v.toUpperCase()
}
const markColour = computed(() => theme.value.highlightColour || theme.value.tints[0] || theme.value.accent)
const navSizes = [{ key: 'small', label: 'Small' }, { key: 'medium', label: 'Medium' }, { key: 'large', label: 'Large' }] as const
const cases = [{ key: 'none', label: 'As typed' }, { key: 'capitalize', label: 'Title Case' }, { key: 'uppercase', label: 'CAPITALS' }] as const
const caseFields = [{ key: 'headingCase', label: 'Headings' }, { key: 'navCase', label: 'Menu links' }, { key: 'buttonCase', label: 'Buttons' }] as const

function setHex(key: typeof colours[number]['key'], value: string) {
    const v = value.trim().startsWith('#') ? value.trim() : `#${value.trim()}`
    if (/^#[0-9a-f]{6}$/i.test(v)) theme.value[key] = v.toUpperCase()
}

async function save() {
    status.value = 'saving'
    try {
        const res = await $fetch<SiteTheme>(`/api/sites/${siteId}/theme`, { method: 'PUT', body: theme.value })
        saved.value = { ...DEFAULT_THEME, ...res }
        theme.value = { ...saved.value }
        status.value = 'saved'
        await refreshSite()
    } catch {
        status.value = 'error'
    }
}

// The sample shows every theme option somewhere: tinted chips and cards only once there are tints to show
const sample = computed<Block[]>(() => {
    const tinted = theme.value.tints.some(Boolean)
    return [
        { id: 's1', type: 'hero', props: { eyebrow: 'Welcome', heading: theme.value.highlight === 'marker' ? 'A headline that ==says what you do==' : 'A headline that says what you do', text: 'A sentence or two underneath, in your paragraph colour and font.', buttonLabel: 'Get in touch', buttonUrl: '', button2Label: 'See our work', button2Url: '', chips: tinted ? 'Friendly\nFast\nLocal' : '' } },
        { id: 's2', type: 'services', props: { style: tinted ? 'tints' : 'plain', columns: '3', eyebrow: '01 Services', heading: 'What we do', intro: '', items: [{ title: 'First service', text: 'Short description.' }, { title: 'Second service', text: 'Short description.' }, { title: 'Third service', text: 'Short description.' }] } },
        { id: 's3', type: 'reviews', props: { layout: 'cards', eyebrow: '02 Kind words', heading: '', note: '', buttonLabel: '', buttonUrl: '', items: [{ name: 'A happy customer', role: 'Owner, a local business', photo: '', quote: 'A short review, shown in a card.', tint: tinted ? 'tint4' : '' }] } },
        { id: 's4', type: 'cta', props: { heading: 'Ready to start?', text: '', buttonLabel: 'Book a call', buttonUrl: '' } }
    ]
})

function setFont(key: FontKey, f: GoogleFont) {
    theme.value[key] = f.name
    theme.value[`${key}Css`] = fontCss(f)
    theme.value[`${key}Kind`] = f.kind
}
</script>

<template>
    <div class="page">
        <div class="head">
            <h1>Theme</h1>
            <div class="row phone-save" :class="{ dirty }">
                <span v-if="status === 'saved' && !dirty" class="muted" role="status">Saved. Your live site uses the new theme now.</span>
                <span v-if="status === 'error'" class="err" role="alert">Couldn’t save. Check your connection and try again.</span>
                <button class="btn btn-ghost" type="button" :disabled="!dirty" @click="theme = { ...saved }">Discard changes</button>
                <button class="btn btn-dark" type="button" :disabled="!dirty || status === 'saving'" @click="save">{{ status === 'saving' ? 'Saving…' : 'Save theme' }}</button>
            </div>
        </div>

        <div class="two">
            <div class="controls">
                <section class="panel box" aria-labelledby="pr-h">
                    <h2 id="pr-h">Start from a palette</h2>
                    <div class="presets">
                        <button v-for="p in THEME_PRESETS" :key="p.name" type="button" class="preset" @click="applyPreset(p.theme)">
                            <span class="swatches" aria-hidden="true">
                                <i :style="{ background: p.theme.primary }" /><i :style="{ background: p.theme.dark }" /><i :style="{ background: p.theme.soft }" />
                            </span>
                            {{ p.name }}
                        </button>
                    </div>
                </section>

                <section class="panel box" aria-labelledby="b-h">
                    <h2 id="b-h">Logo and icon</h2>
                    <div class="field">
                        <span class="lb">Logo</span>
                        <div class="img-row">
                            <img v-if="theme.logo" :src="theme.logo" alt="" class="logo-prev">
                            <span v-else class="muted">No logo yet. Your site name shows instead.</span>
                            <MediaPicker :site-id="siteId" @pick="theme.logo = $event.url" />
                            <button v-if="theme.logo" class="btn btn-plain btn-sm" type="button" @click="theme.logo = ''">Remove</button>
                        </div>
                    </div>
                    <div v-if="theme.logo" class="field">
                        <span class="lb">Logo for dark backgrounds (optional)</span>
                        <div class="img-row">
                            <img v-if="theme.logoOnDark" :src="theme.logoOnDark" alt="" class="logo-prev dark">
                            <span v-else class="muted">Used on a dark or coloured header or footer, e.g. a white version.</span>
                            <MediaPicker :site-id="siteId" @pick="theme.logoOnDark = $event.url" />
                            <button v-if="theme.logoOnDark" class="btn btn-plain btn-sm" type="button" @click="theme.logoOnDark = ''">Remove</button>
                        </div>
                    </div>
                    <div v-if="theme.logo" class="field">
                        <label for="lh">Logo height: {{ theme.logoHeight }}px</label>
                        <input id="lh" v-model.number="theme.logoHeight" type="range" min="20" max="96" step="2">
                    </div>
                    <div class="field">
                        <span class="lb">Browser tab icon (favicon)</span>
                        <div class="img-row">
                            <img v-if="theme.favicon" :src="theme.favicon" alt="" class="fav-prev">
                            <span v-else class="muted">None</span>
                            <MediaPicker :site-id="siteId" @pick="theme.favicon = $event.url" />
                            <button v-if="theme.favicon" class="btn btn-plain btn-sm" type="button" @click="theme.favicon = ''">Remove</button>
                        </div>
                        <span class="help">A square image works best, at least 64 × 64.</span>
                    </div>
                </section>

                <section class="panel box" aria-labelledby="c-h">
                    <h2 id="c-h">Colours</h2>
                    <div class="field">
                        <span class="lb">Light or dark</span>
                        <div class="seg" role="group" aria-label="Light or dark">
                            <button type="button" :class="{ on: theme.scheme === 'light' }" :aria-pressed="theme.scheme === 'light'" @click="theme.scheme = 'light'">Light</button>
                            <button type="button" :class="{ on: theme.scheme === 'dark' }" :aria-pressed="theme.scheme === 'dark'" @click="theme.scheme = 'dark'">Dark</button>
                        </div>
                        <span v-if="theme.scheme === 'dark'" class="help">Your Dark colour becomes the page background, with light text.</span>
                    </div>
                    <div v-for="c in colours" :key="c.key" class="colour">
                        <label class="swatch" :style="{ background: theme[c.key] }">
                            <span class="visually-hidden">Change {{ c.name }} colour</span>
                            <input v-model="theme[c.key]" type="color">
                        </label>
                        <span class="c-text"><b>{{ c.name }}</b><span class="muted">{{ c.help }}</span></span>
                        <input class="hex" type="text" :value="theme[c.key]" :aria-label="`${c.name} colour code`" maxlength="7" @change="setHex(c.key, ($event.target as HTMLInputElement).value)">
                    </div>
                    <div class="field tints">
                        <span class="lb">Extra colours (tints)</span>
                        <span class="help">Up to four soft colours for cards, chips and section backgrounds. Words on them are picked to read well.</span>
                        <div v-for="(t, i) in theme.tints" :key="i" class="colour">
                            <label class="swatch" :style="{ background: t }">
                                <span class="visually-hidden">Change tint {{ i + 1 }}</span>
                                <input type="color" :value="t" @input="setTint(i, ($event.target as HTMLInputElement).value)">
                            </label>
                            <span class="c-text"><b>Tint {{ i + 1 }}</b></span>
                            <input class="hex" type="text" :value="t" :aria-label="`Tint ${i + 1} colour code`" maxlength="7" @change="setTint(i, ($event.target as HTMLInputElement).value)">
                            <button class="btn btn-plain btn-sm" type="button" :aria-label="`Remove tint ${i + 1}`" @click="removeTint(i)">Remove</button>
                        </div>
                        <button v-if="theme.tints.length < 4" class="btn btn-ghost btn-sm add-tint" type="button" @click="addTint">Add a colour</button>
                    </div>
                    <ThemeChoice v-for="c in choices.colours" :key="c.key" :choice="c" :value="String(theme[c.key])" @pick="setChoice(c.key, $event)" />
                </section>

                <section class="panel box" aria-labelledby="t-h">
                    <h2 id="t-h">Text and shapes</h2>
                    <FontPicker id="fh" label="Headings font" :model-value="theme.headingFont" @pick="setFont('headingFont', $event)" />
                    <FontPicker id="fb" label="Paragraphs font" :model-value="theme.bodyFont" @pick="setFont('bodyFont', $event)" />
                    <div class="field">
                        <FontPicker id="fl" label="Labels font (optional)" :model-value="theme.labelFont" @pick="setFont('labelFont', $event)" />
                        <span class="help">For the small labels above headings. A monospace font suits code style labels.</span>
                        <button v-if="theme.labelFont" class="btn btn-plain btn-sm clear" type="button" @click="theme.labelFont = ''; theme.labelFontCss = ''; theme.labelFontKind = ''">Use the paragraphs font</button>
                    </div>
                    <div class="field">
                        <span class="lb">Page titles (the big heading at the top)</span>
                        <div class="seg" role="group" aria-label="Page title size">
                            <button v-for="z in titleSizes" :key="z.key" type="button" :class="{ on: theme.titleSize === z.key }" :aria-pressed="theme.titleSize === z.key" @click="theme.titleSize = z.key">{{ z.label }}</button>
                        </div>
                    </div>
                    <div class="field">
                        <span class="lb">Section headings</span>
                        <div class="seg" role="group" aria-label="Section heading size">
                            <button v-for="z in sizes" :key="z.key" type="button" :class="{ on: theme.headingSize === z.key }" :aria-pressed="theme.headingSize === z.key" @click="theme.headingSize = z.key">{{ z.label }}</button>
                        </div>
                    </div>
                    <div class="field">
                        <span class="lb">Heading weight</span>
                        <div class="seg" role="group" aria-label="Heading weight">
                            <button type="button" :class="{ on: theme.headingWeight !== 'regular' }" :aria-pressed="theme.headingWeight !== 'regular'" @click="theme.headingWeight = 'bold'">Bold</button>
                            <button type="button" :class="{ on: theme.headingWeight === 'regular' }" :aria-pressed="theme.headingWeight === 'regular'" @click="theme.headingWeight = 'regular'">Regular</button>
                        </div>
                    </div>
                    <div class="field">
                        <span class="lb">Labels above headings</span>
                        <div class="seg" role="group" aria-label="Labels above headings">
                            <button v-for="l in labelStyles" :key="l.key" type="button" :class="{ on: theme.labelStyle === l.key }" :aria-pressed="theme.labelStyle === l.key" @click="theme.labelStyle = l.key">{{ l.label }}</button>
                        </div>
                        <div class="seg" role="group" aria-label="Marks around labels">
                            <button v-for="m in labelMarks" :key="m.key" type="button" :class="{ on: shownMarks === m.key }" :aria-pressed="shownMarks === m.key" @click="theme.labelMarks = m.key">{{ m.label }}</button>
                        </div>
                        <div class="seg" role="group" aria-label="Label size">
                            <button v-for="z in labelSizes" :key="z.key" type="button" :class="{ on: (theme.labelSize || 'medium') === z.key }" :aria-pressed="(theme.labelSize || 'medium') === z.key" @click="theme.labelSize = z.key">{{ z.label }}</button>
                        </div>
                        <span class="help">Start a label with a number, like “01 What I do”, to number your sections.</span>
                    </div>
                    <div class="field">
                        <span class="lb">Highlighter</span>
                        <div class="seg" role="group" aria-label="Highlighter">
                            <button type="button" :class="{ on: theme.highlight !== 'marker' }" :aria-pressed="theme.highlight !== 'marker'" @click="theme.highlight = 'none'">Off</button>
                            <button type="button" :class="{ on: theme.highlight === 'marker' }" :aria-pressed="theme.highlight === 'marker'" @click="theme.highlight = 'marker'">Marker</button>
                        </div>
                        <span class="help">Highlight words in headings and text with the Highlight button in the page editor.</span>
                        <div v-if="theme.highlight === 'marker'" class="colour">
                            <label class="swatch" :style="{ background: markColour }">
                                <span class="visually-hidden">Change highlighter colour</span>
                                <input type="color" :value="markColour" @input="setHighlightColour(($event.target as HTMLInputElement).value)">
                            </label>
                            <span class="c-text"><b>Highlighter colour</b><span class="muted">{{ theme.highlightColour ? 'Your own colour' : 'Leave empty to use your first tint, or the accent colour' }}</span></span>
                            <input class="hex" type="text" :value="theme.highlightColour" placeholder="Auto" aria-label="Highlighter colour code" maxlength="7" @change="setHighlightColour(($event.target as HTMLInputElement).value)">
                        </div>
                    </div>
                    <div class="field">
                        <span class="lb">Menu links</span>
                        <div class="seg" role="group" aria-label="Menu link size">
                            <button v-for="z in navSizes" :key="z.key" type="button" :class="{ on: theme.navSize === z.key }" :aria-pressed="theme.navSize === z.key" @click="theme.navSize = z.key">{{ z.label }}</button>
                        </div>
                    </div>
                    <div v-for="cf in caseFields" :key="cf.key" class="field">
                        <span class="lb">{{ cf.label }} lettering</span>
                        <div class="seg" role="group" :aria-label="`${cf.label} lettering`">
                            <button v-for="c in cases" :key="c.key" type="button" :class="{ on: theme[cf.key] === c.key }" :aria-pressed="theme[cf.key] === c.key" @click="theme[cf.key] = c.key">{{ c.label }}</button>
                        </div>
                    </div>
                    <div class="field">
                        <span class="lb">Button corners</span>
                        <div class="seg" role="group" aria-label="Button corners">
                            <button v-for="c in corners" :key="c.key" type="button" :class="{ on: theme.corners === c.key }" :aria-pressed="theme.corners === c.key" @click="theme.corners = c.key">{{ c.label }}</button>
                        </div>
                    </div>
                    <div class="field">
                        <span class="lb">Card corners</span>
                        <div class="seg" role="group" aria-label="Card corners">
                            <button type="button" :class="{ on: theme.cardCorners !== 'round' }" :aria-pressed="theme.cardCorners !== 'round'" @click="theme.cardCorners = 'normal'">Slightly rounded</button>
                            <button type="button" :class="{ on: theme.cardCorners === 'round' }" :aria-pressed="theme.cardCorners === 'round'" @click="theme.cardCorners = 'round'">Very rounded</button>
                        </div>
                    </div>
                    <ThemeChoice v-for="c in choices.shapes" :key="c.key" :choice="c" :value="String(theme[c.key])" @pick="setChoice(c.key, $event)" />
                </section>

                <section class="panel box" aria-labelledby="btn-h">
                    <h2 id="btn-h">Buttons</h2>
                    <div class="field">
                        <span class="lb">When pointed at, buttons</span>
                        <div class="seg" role="group" aria-label="Button movement when pointed at">
                            <button v-for="h in hovers" :key="h.key" type="button" :class="{ on: (theme.buttonHover === 'none' ? 'darken' : theme.buttonHover) === h.key }" :aria-pressed="(theme.buttonHover === 'none' ? 'darken' : theme.buttonHover) === h.key" @click="theme.buttonHover = h.key">{{ h.label }}</button>
                        </div>
                    </div>
                    <ThemeChoice v-for="c in choices.buttons" :key="c.key" :choice="c" :value="String(theme[c.key])" @pick="setChoice(c.key, $event)" />
                    <ThemeButtons :theme="theme" @change="theme.buttons = $event" />
                </section>

                <section class="panel box" aria-labelledby="pl-h">
                    <h2 id="pl-h">Page layout</h2>
                    <ThemeChoice v-for="c in choices.layout" :key="c.key" :choice="c" :value="String(theme[c.key])" @pick="setChoice(c.key, $event)" />
                </section>
            </div>

            <section aria-label="Theme preview" class="preview-col">
                <span class="muted">Preview, updates as you change the theme. Page width only shows on your site.</span>
                <div class="preview blocks-area page-area" :style="siteThemeVars(theme)">
                    <SiteHeader :name="site?.name ?? ''" :items="menus?.header ?? []" :theme="theme" :socials="(site?.socials as SiteSocials)" preview />
                    <BlockRenderer :blocks="sample" />
                    <SiteFooter :name="site?.name ?? ''" :items="menus?.footer ?? []" :legal="menus?.legal ?? []" :theme="theme" :socials="(site?.socials as SiteSocials)" :business="((site as { business?: BusinessDetails } | null)?.business)" preview />
                </div>
            </section>
        </div>
    </div>
</template>

<style scoped>
.page { display: flex; flex-direction: column; gap: 24px; }
.head { align-items: center; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
h2 { font-size: 18px; margin: 0; }
.row { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; }
.err { color: var(--danger); font-size: 14px; }

.two { align-items: start; display: grid; gap: 24px; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); }
.controls { display: flex; flex-direction: column; gap: 20px; }
.box { display: flex; flex-direction: column; gap: 14px; padding: 20px; }

.presets { display: grid; gap: 8px; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
.preset { align-items: center; background: var(--white); border: 1.5px solid var(--line); border-radius: var(--radius-lg); color: var(--quarry); cursor: pointer; display: flex; font-family: inherit; font-size: 14px; font-weight: 600; gap: 10px; padding: 10px; text-align: left; }
.preset:hover { border-color: var(--quarry); }
.swatches { display: flex; }
.swatches i { border: 2px solid var(--white); border-radius: 50%; display: block; height: 22px; margin-left: -6px; width: 22px; }
.swatches i:first-child { margin-left: 0; }

.colour { align-items: center; border-top: 1px solid var(--line-soft); display: flex; gap: 12px; padding-top: 12px; }
.swatch { border-radius: var(--radius); box-shadow: inset 0 0 0 1px rgb(46 52 69 / 15%); cursor: pointer; flex: none; height: 40px; position: relative; width: 40px; }
.swatch input { cursor: pointer; height: 100%; inset: 0; opacity: 0; position: absolute; width: 100%; }
.swatch:focus-within { outline: 3px solid var(--lichen); outline-offset: 2px; }
.c-text { display: flex; flex: 1; flex-direction: column; }
.c-text b { font-size: 15px; font-weight: 600; }
.hex { border: 1.5px solid var(--line); border-radius: var(--radius); color: var(--text-body); font-family: ui-monospace, monospace; font-size: 13px; height: 34px; padding: 0 8px; width: 92px; }
.hex:focus { border-color: var(--quarry); outline: none; }
.tints { gap: 8px; }
.add-tint, .clear { align-self: flex-start; }

.field label, .lb { font-size: 14px; font-weight: 600; }
.inp { font-size: 15px; height: 42px; }
.seg { align-self: flex-start; background: var(--mist); border-radius: var(--radius-lg); display: inline-flex; flex-wrap: wrap; gap: 2px; padding: 3px; }
.seg button { background: transparent; border: 0; border-radius: var(--radius); color: var(--text-body); cursor: pointer; font-family: inherit; font-size: 14px; font-weight: 600; height: 34px; padding: 0 12px; }
.seg button.on { background: var(--white); box-shadow: 0 1px 2px rgb(46 52 69 / 15%); color: var(--quarry); }

.preview-col { display: flex; flex-direction: column; gap: 10px; position: sticky; top: 24px; }
.preview { background: var(--site-bg); border-radius: var(--radius-lg); box-shadow: 0 0 0 1px var(--line), 0 12px 32px rgb(46 52 69 / 10%); color: var(--site-text); font-family: var(--site-body-font); overflow: hidden; pointer-events: none; }
/* Scaled down from the site's own sizes, so title size and section spacing still show */
.preview :deep(.blk) { padding: calc(var(--site-pad, 72px) * .6) 0; }
.preview :deep(.hero h1) { font-size: calc(var(--site-h1-size, 64px) * .6); }

@media (max-width: 1100px) {
    .two { grid-template-columns: minmax(0, 1fr); }
    .preview-col { position: static; }
}
.img-row { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; }
.logo-prev.dark { background: var(--quarry); }
.logo-prev { background: var(--mist); border-radius: 4px; height: 40px; max-width: 180px; object-fit: contain; padding: 4px; }
.fav-prev { border-radius: 4px; height: 32px; object-fit: cover; width: 32px; }
input[type="range"] { width: 100%; }
</style>
