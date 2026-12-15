# Tea Break phase 1: theme foundations, implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the theme options Tea Break needs (tints, text on the main colour, label font and code-style labels, giant titles, tight headings, highlighter, outlined cards, button outline, tilt, wide pages, roomy sections, tinted section backgrounds) without changing how any existing site looks.

**Architecture:** Every option reaches pages only as CSS variables from `siteThemeVars` (the live site, the editor canvas and the theme preview all use them). An option at its default emits no new variable, and every CSS rule that uses a new variable falls back to today's value. A snapshot test locks today's variables for the default theme and every preset.

**Tech Stack:** Nuxt 4, Vue SFCs with scoped CSS, Vitest, Tiptap.

**Spec:** `docs/superpowers/specs/2026-12-15-tea-break-design.md`

## Global Constraints

- Other sites must look identical: an option at its default adds no CSS variable; every rule using a new variable falls back to today's value.
- `DEFAULT_THEME` values for new keys mean "today's look". The theme screen saves the whole theme with defaults filled in.
- 4-space indent, single quotes, no semicolons, no trailing commas. Scoped CSS, no Tailwind.
- CMS copy: sentence case, plain words, no exclamation marks.
- `==words==` only highlights when the highlighter is on; otherwise it shows exactly as typed (CSS puts the `==` back).

## Review Focus

- A site with `highlight` off whose text contains `==`: it must still read `==` (test: richText parse + MarkText render keeps the characters; CSS restores them).
- An old saved theme with none of the new keys: `siteThemeVars` output is unchanged (snapshot test over DEFAULT_THEME and every preset, plus a theme with only old keys).
- A `<button class="blk-btn">` (form submit) with the button outline off: no border appears (ring uses box-shadow with a no-op fallback, never `border`).
- Bad values in saved themes (`tints: ['red', 5]`, 6 tints, `labelStyle: 'loud'`): dropped by `cleanTheme` (test).
- Labels starting with a number like "24 hour call-out" on a normal site: the text reads the same (test: split keeps the space; CSS adds brackets only in code style).

---

### Task 1: Lock today's theme output

**Files:**
- Create: `tests/unit/themeUnchanged.test.ts` (and its `__snapshots__`)

- [ ] **Step 1:** Write `it('gives the same CSS variables as before for the default theme and every preset')`: `expect(siteThemeVars(DEFAULT_THEME)).toMatchSnapshot()`, one snapshot per `THEME_PRESETS` entry, one for `{ primary: '#FF5B1F', labelStyle: 'plain', corners: 'round', cardCorners: 'round' }`, and `themeFontsHref` for each.
- [ ] **Step 2:** Run `yarn test tests/unit/themeUnchanged.test.ts`: snapshots written, PASS.
- [ ] **Step 3:** Commit.

### Task 2: Theme types, cleaning, variables

**Files:**
- Modify: `shared/types/index.ts` (SiteTheme, ThemeColourChoice), `shared/utils/siteTheme.ts`, `app/utils/siteThemeVars.ts`, `server/utils/themeFonts.ts`
- Test: `tests/unit/theme.test.ts`

**Produces:**
- `SiteTheme` keys from the spec: `tints`, `onPrimary`, `labelFont`, `labelFontCss`, `labelFontKind`, `labelStyle` (+ `'mono'`), `titleSize` (+ `'giant'`), `headingSpacing`, `highlight`, `highlightColour`, `cardStyle`, `buttonBorder`, `tilt`, `width`, `sectionSpace`. `ThemeColourChoice` + `'tint1' | 'tint2' | 'tint3' | 'tint4'`.
- `DEFAULT_THEME` additions: `tints: []`, `onPrimary: 'auto'`, `labelFont: ''`, `labelFontCss: ''`, `labelFontKind: ''`, `headingSpacing: 'normal'`, `highlight: 'none'`, `highlightColour: ''`, `cardStyle: 'flat'`, `buttonBorder: 'none'`, `tilt: 'none'`, `width: 'normal'`, `sectionSpace: 'normal'`.
- `primaryTextColour(theme: SiteTheme): string` in siteTheme.ts (auto = `readableOn(primary)`, dark = theme dark, light = `#FFFFFF`), used by `buttonColours` and `siteThemeVars`.
- Variables, each only when its option is not the default:
  - tints: `--site-tint-N`, `--site-tint-N-text` (readableOn)
  - labelFont: `--site-label-font`
  - labelStyle mono: `--site-eyebrow-font: var(--site-label-font, ui-monospace, monospace)`, `--site-eyebrow-weight: 400`, `--site-eyebrow-colour: currentcolor`, `--site-eyebrow-size: 13px`, `--site-eyebrow-tracking: .06em`, `--site-eb-open: '[ '`, `--site-eb-close: ' ]'`, `--site-eb-sep: '— '`
  - giant: `--site-h1-size: clamp(52px, 8vw, 100px)`
  - tight: `--site-h1-leading: .92`, `--site-h2-leading: .95`, `--site-h1-tracking: -.045em`, `--site-heading-tracking: -.04em`
  - marker: `--site-mark` (highlightColour, else first tint, else accent), `--site-mark-text`, `--site-mark-dark` (primary), `--site-mark-dark-text`, `--site-mark-pad: .08em`, `--site-mark-open: ''`, `--site-mark-close: ''`
  - outlined: `--site-card-border: 2px solid <heading>`, `--site-shadow: none`, `--site-hover-move: none`, `--site-hover-filter: brightness(.95)`
  - ink buttons: `--btn-ring: inset 0 0 0 2px <heading>`
  - tilt: `--site-tilt: 1`
  - wide: `--site-width: 1240px`, `--site-gutter: 40px`, `--site-gutter-phone: 18px`
  - roomy: `--site-pad: 96px`, `--site-pad-phone: 48px`
- `sectionColour` handles tint1–4 (missing tint → soft).

- [ ] **Step 1: Write failing tests** in `theme.test.ts`: `cleanTheme({ tints: ['#9be7c4', 'red', 5, '#FFC9DD', '#FFE066', '#D9D2FF', '#000000'] }).tints` equals `['#9BE7C4', '#FFC9DD', '#FFE066', '#D9D2FF']`; unknown values for each new select key are dropped; `labelFont` follows the same name rule as `headingFont`; `primaryTextColour({ primary: '#FF5B1F', dark: '#16150F', onPrimary: 'dark' })` is `'#16150F'` and with `'auto'` equals `readableOn('#FF5B1F')`; `siteThemeVars({ tints: ['#9BE7C4'] })['--site-tint-1']` is `'#9BE7C4'` and `'--site-tint-1-text'` is `readableOn('#9BE7C4')`; `siteThemeVars({ highlight: 'marker' })['--site-mark']` is the accent; with a tint it's the tint; with `highlightColour` that; `siteThemeVars({ cardStyle: 'outlined' })['--site-shadow']` is `'none'`; `themeFontsHref` includes the label font only when set.
- [ ] **Step 2:** Run `yarn test tests/unit/theme.test.ts`: FAIL.
- [ ] **Step 3:** Implement types, `cleanTheme` (tints: up to 4 valid hexes, uppercased; `pick` for each new select; `highlightColour` hex; label font like the other two), `primaryTextColour`, `siteThemeVars` additions, `themeFontsHref` + `themeFontStack` accepting `'labelFont'`, and `resolveThemeFonts` looping over `labelFont` too.
- [ ] **Step 4:** Run `yarn test`: all PASS, including Task 1 snapshots unchanged.
- [ ] **Step 5:** Commit.

### Task 3: Highlighter text and code-style labels

**Files:**
- Create: `shared/utils/markText.ts`, `app/components/MarkText.vue`, `app/components/EyebrowText.vue`
- Modify: `shared/utils/richText.ts`, `app/components/RichText.vue`, `app/components/RichEditor.client.vue`, `app/components/BlockField.vue`, `shared/utils/blockTypes.ts` (`mark?: boolean` on BlockField; set on `heading`), the 12 eyebrow and 10 heading render sites listed by `grep -rn 'class="blk-eyebrow"\|{{ heading }}' app`, `BlockQuote.vue` text, `ProjectHeader.vue` title
- Test: `tests/unit/richText.test.ts`, `tests/unit/markText.test.ts`

**Produces:**
- `splitMarks(text: string): { mark: boolean, text: string }[]` — `==a==` pairs; unmatched `==` stays text; `\=` escapes.
- `splitEyebrow(text: string): { num: string, rest: string } | null` — `/^(\d{1,3})\s+(\S.*)$/`.
- RichInline gains `{ t: 'mark', c: RichInline[] }`; `docToRich` writes a Tiptap `highlight` mark as `==…==` and escapes `=` as `\=`.
- `<MarkText :text>` renders `<mark class="hl">` pieces; `<EyebrowText :text>` renders `<span class="eb-n">01</span><span class="eb-sep"> </span>rest`, or `<span class="eb-all">text</span>`.
- CSS in `blocks.css`: `mark.hl` background gradient with `var(--site-mark, transparent)`, `color: var(--site-mark-ink, inherit)`, `padding: 0 var(--site-mark-pad, 0)`, `::before/::after { content: var(--site-mark-open, '==') }`; `.sec.bg-dark { --site-mark: var(--site-mark-dark); --site-mark-ink: var(--site-mark-dark-text) }`; eyebrow pseudo-elements from `--site-eb-*` with `content: var(..., none)` (open/close around `.eb-all` and `.eb-n`, sep after `.eb-sep`), `font-family: var(--site-eyebrow-font, inherit)`, `letter-spacing: var(--site-eyebrow-tracking, .08em)`.
- SECTION_FIELDS gains `sectionMark` (`''` Theme colour, tint1–4 "Tint 1"…) after `sectionReveal`; BlockView adds class `mark-tintN`; blocks.css `.sec.mark-tintN { --site-mark: var(--site-tint-N); --site-mark-ink: var(--site-tint-N-text) }` after the bg rules.
- BlockField: fields with `mark` get a "Highlight" button that wraps the selected words in `==`; help: "Select words and press Highlight. Shows when Theme › Highlighter is on."
- RichEditor: a toolbar "Highlight" button using a `Mark.create({ name: 'highlight' })` (no new dependency), parse `<mark>`, render `mark`.

- [ ] **Step 1: Write failing tests**: `splitMarks('Websites that ==just work==.')` equals `[{mark:false,text:'Websites that '},{mark:true,text:'just work'},{mark:false,text:'.'}]`; `splitMarks('a == b')` is one plain piece; `splitMarks('\\=\\=x')` is plain `'==x'`; `splitEyebrow('01 What I do')` → `{num:'01',rest:'What I do'}`, `splitEyebrow('Recent work')` → null; `parseRich('I build ==sites== well')` has a mark piece; `docToRich(richToDoc(s)) === s` for `'Built to ==last==, really'` and for `'a \\= b'`; `richToPlain('==x==')` is `'x'`.
- [ ] **Step 2:** Run: FAIL.
- [ ] **Step 3:** Implement the utils, components, CSS, field flag, section field and editor buttons; swap the render sites to `<MarkText>` / `<EyebrowText>`.
- [ ] **Step 4:** `yarn test` and `yarn typecheck`: PASS.
- [ ] **Step 5:** Commit.

### Task 4: Shapes, spacing and buttons in CSS

**Files:**
- Modify: `app/assets/css/blocks.css`, the components with hard-coded shadows or hover lifts (`BlockProjects`, `BlockSocials`, `BlockImageText`, `BlockAppCards`, `BlockAppSpotlight`, `BlockHero` badge, `ShowcaseFrame`, `BlockCarousel`, `BlockBeforeAfter`), `BlockHero.vue` (h1 leading/tracking/size vars), `SiteHeader.vue` / `SiteFooter.vue` inner widths

**Produces (CSS contract later phases use):**
- Every decorative shadow is `box-shadow: var(--site-shadow, <today's value>)`; every hover lift is `transform: var(--site-hover-move, <today's value>)`.
- `.blk-card` gets `border: var(--site-card-border, 0)` only where it already has no border… use `box-shadow: var(--site-card-ring, <today>)` where a border would change size.
- `.blk-inner { max-width: var(--site-width, 1120px); padding: 0 var(--site-gutter, 24px) }`, phone `var(--site-gutter-phone, 24px)`; header and footer inner widths use the same variables.
- `.sec { --blk-pad: var(--site-pad, 72px) }`, phone `var(--site-pad-phone, 48px)`.
- `.blk-btn { box-shadow: var(--btn-ring, 0 0 #0000) }`, hover `var(--btn-ring, 0 0 #0000), var(--btn-hover-shadow, 0 0 #0000)`.
- `--site-tilt` reset to 0 under 700px and reduced motion (`.sec`).
- Section tints: `.sec.bg-tint1..4` background `var(--site-tint-N, var(--site-surface))` with heading/text/muted `var(--site-tint-N-text, …)`; added after the existing bg rules; SECTION_FIELDS `sectionBg` options gain Tint 1–4 at the end.
- h1/h2: line-height `var(--site-h1-leading, 1.02)` / `var(--site-h2-leading, 1.1)`, hero tracking `var(--site-h1-tracking, var(--site-heading-tracking, -.035em))`.

- [ ] **Step 1:** Make the CSS changes.
- [ ] **Step 2:** `yarn typecheck`, `yarn test`.
- [ ] **Step 3:** Screenshot every baseline page and compare: `node compare.mjs baseline after` must report everything identical (apart from known iframe-free noise). Any difference is a leak to fix before committing.
- [ ] **Step 4:** Commit.

### Task 5: Theme screen

**Files:**
- Modify: `app/pages/sites/[siteId]/theme.vue`, `app/components/FontPicker.vue` only if it can't take a third key

- [ ] **Step 1:** Add controls (sentence case):
  - Colours: "Extra colours (tints)" — up to four swatches with hex inputs, "Add a colour", "Remove"; help "Pastel colours for cards, chips and sections. Text on them is picked to read well."; "Text on the main colour": Automatic / Dark / White.
  - Text and shapes: "Labels font (optional)" FontPicker; labels choice adds "Code style, like [ 01 ] — Label"; title sizes add "Giant"; "Heading spacing": Normal / Tight; "Highlighter": Off / Marker, with a colour swatch ("Leave empty to use your first tint"); "Cards": Flat / Outlined, help "Outlined: a dark outline and no shadows"; "Tilted stickers and quotes": Straight / Playful.
  - Buttons: "Button outline": None / Dark outline.
  - New panel "Page layout": "Page width": Normal / Wide; "Space between sections": Normal / More.
- [ ] **Step 2:** Preview sample: when the highlighter is on, the sample hero heading reads `A headline that ==says what you do==`.
- [ ] **Step 3:** `yarn typecheck`; open the theme screen on the dev danhorne site, switch each option, check the preview, then Discard changes (nothing saved).
- [ ] **Step 4:** Commit.

### Task 6: Phase check

- [ ] Full baseline comparison again (all identical), `yarn typecheck`, `yarn test`.
- [ ] Turn the options on in the theme screen preview only (not saved) and screenshot desktop and 390px for Dan.
