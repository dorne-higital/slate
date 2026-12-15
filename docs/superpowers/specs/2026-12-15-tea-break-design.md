# Tea Break: theme and block work (design)

Status: draft, waiting for Dan's OK. Sources: the "Tea Break full site" artifact (1sDKxqSbJVLETZgassoyKM) and the
design system tab of "7 redesigns" (65VauCQArs1iLFeY6PrdM1, direction 07).

## Intent

Make the Tea Break look buildable from the CMS by any client site, then rebuild danhorne.co.uk with it.
Everything is a theme option, a block variant or a block field. Nothing is wired to danhorne.

## Rules

- Defaults stay exactly as today. A new select option is never first in its list (`choice()` takes the first as the default).
- Old saved blocks and themes keep working. Nothing is renamed or removed.
- Prefer a variant of an existing block over a new block.
- Dev Neon branch only. No `db:migrate:prod` without asking. (The plan below needs no migration.)

## What the code already has (and corrections to the brief)

- **Forms have no Turnstile.** Public forms use a honeypot and a start-time check (`/api/public/forms/{id}`). The chat posts to the same endpoint with the same checks.
- **Before/after already uses a real `<input type=range>`**, laid invisibly over the picture. It needs a visible focus ring, label chips and the outlined frame, not a rewrite.
- **The 404 page is already a block page per site** (`SYSTEM_PAGES` `/_404`, a centred hero). It gets the theme for free; the hero needs a sticker and a third button.
- **There's no "next project" banner today.** "More like this" is new, not a replacement.
- **Block headings are plain text**, not rich text, so the highlighter needs a small marker syntax (below).
- **"Cookie settings" only shows when the site uses Google Analytics or Meta Pixel**, the only tools that need consent. That rule stays: a cookie panel with nothing to switch would be misleading. The panel gets restyled to the theme.
- `readableOn('#FF5B1F')` gives white, so ink-on-Signal needs a theme option (`onPrimary`).
- Hero split + rounded picture already has a `tag` and a `badge`; they become the stickers.
- Logos and tools already has "Name tags"; the tool chips are a variant of it.

## Highlighter

- Typed as `==words==` in any heading field, Big statement and rich text. Old text never contains `==`, so nothing changes for it.
- CMS: a "Highlight" button on heading fields (wraps the selection) and in the rich text toolbar (a Tiptap mark that round-trips to `==`).
- Rendered as `<mark class="hl">` built from text nodes, never HTML.
- Colour: theme `highlightColour` by default. A section option "Highlighter colour" (theme, tint 1–4) overrides it for that block. On dark sections it uses the main colour, with readable text.
- With `highlight: 'none'` (the default) a `<mark>` shows as plain text, so a site that switches it off loses nothing.

## SiteTheme additions (all optional; unset = today)

```ts
// Colours
tints?: string[]                 // up to 4 #RRGGBB, exposed as --site-tint-1..4 and --site-tint-n-text
onPrimary?: 'auto' | 'dark' | 'light'   // text on the main colour; auto = readableOn (today)
// Type
labelFont?: string               // third font for labels, plus labelFontCss / labelFontKind like the others
labelFontCss?: string
labelFontKind?: string
labelStyle?: 'colour' | 'plain' | 'mono'   // 'mono': label font, caps, "[ Label ]"; "01 Label" → "[ 01 ] — Label"
titleSize?: ThemeSize | 'giant'  // giant: clamp(52px, 8vw, 100px)
headingSpacing?: 'normal' | 'tight'      // tight: line-height .92 / .95, tracking -.045em / -.04em
// Highlighter
highlight?: 'none' | 'marker'
highlightColour?: string         // #RRGGBB; empty = first tint, else accent
// Shape
cardStyle?: 'flat' | 'outlined'  // outlined: 2px heading-colour border, no shadows anywhere, hover darkens
buttonBorder?: 'none' | 'ink'    // 2px heading-colour border on every button
tilt?: 'none' | 'playful'        // stickers and quote cards tilt 1–8° on wide screens; never on phones or reduced motion
// Layout
width?: 'normal' | 'wide'        // wide: 1240px container, 40px sides (18px on phones)
sectionSpace?: 'normal' | 'roomy'      // roomy: 96px, 48px on phones
headerStrip?: boolean            // the utility strip above the header
headerStripLeft?: string         // max 80
headerStripRight?: string        // max 80
headerStripDot?: boolean         // a dot in the main colour before the right text
headerCurrent?: 'none' | 'marker'      // current page's link marked with the highlighter
headerButton?: 'main' | 'dark'   // header button in the main colour (today) or the dark colour
mobileMenu?: 'plain' | 'tinted'  // tinted: links as tint blocks (needs tints), full-width main button
projectHeader?: 'classic' | 'strip'    // strip: chip, big title, facts strip, buttons, then a wide cover
projectMore?: boolean            // "More like this" on project pages
projectAskLabel?: string         // e.g. "Want one like this?" (empty = no button)
projectAskUrl?: string
```

`ThemeColourChoice` gains `'tint1' | 'tint2' | 'tint3' | 'tint4'` (section backgrounds, header and footer colour). An
unset tint falls back to the soft colour.

## Closing call to action, site-wide

A new system page, "Closing section" (`/_closing`), edited in the normal page editor with draft, publish and
versions. Its published blocks show above the footer on every page and project, except system pages and pages
that hold a Form block (that rule covers Contact). Empty by default, so existing sites show nothing new. No
migration: it's a row in `pages` like the 404.

## Category colours

Project categories take tints in the order they first appear in the Projects list. For danhorne: New build, Redesign,
Personal map to tints 1, 2, 3 (mint, bubblegum, lilac, with butter as tint 4 and the highlighter). Used by project
cards, the project page chip, filter chips and "More like this".

## Audit: design section → block

Every new select option is added after the existing ones. "Tint" item fields are a select: Automatic (in turn) · Tint 1–4 · White.

| Design section | Block | | What it needs |
|---|---|---|---|
| Home hero | Hero | update | layout `chat` (words left, chat card right, hidden on phones); fields `chatName`, `chatStatus`, `chatAvatar`, `chatMessages` (one bubble per line), `chatReplies` (one per line, `Label \| /address`); `chips` (one per line, tinted in turn); `tag` reused as the tilted sticker |
| Stats band | Numbers | update | `style`: plain (today) · band (number beside a two-line label, numbers in the tints, number above label on phones). Dark comes from the section background |
| Services | Services | update | `style`: plain · tint cards (outlined, number, title, line, link; snap-scroll row on phones); item fields `tint`, `linkLabel`, `url` |
| Recent work | Projects | update | `cards`: + outlined (inset picture, name, tinted category chip, year, "View project →"); the existing header link becomes a small outline button with outlined cards |
| Apps | App cards | update | `style`: + tint cards (tint fill, tilted phone screenshot); item fields `screenUrl`, `screenAlt`, `tint`. Subtitle becomes the chip, store and "Read more" links already exist |
| Who am I | Image and text | small | round style gets the outline; highlighting comes from the theme |
| How it works | Steps | update | `style`: plain · ruled (ink top rule, tinted number tags, thin rules between columns, stacks on phones); item `tint` |
| Kind words | Reviews | update | `layout`: + cards (tinted, outlined, tilted in turn; one review shows big); fields `note` (rich) and a button, shown beside a single card; item `tint` |
| Closing CTA | CTA, in the new "Closing section" system page | update | `style`: + split (heading left, buttons right); second button (`button2Label`, `button2Url`) |
| Work intro | Hero | update | `height`: + short (page intro padding) |
| Work grid | Projects | update | `counts`: hide · show (counts on filter chips); category chips use category tints |
| Project header + facts | ProjectHeader | update | theme `projectHeader: strip`; facts from `ProjectMeta.year` + `details`; first link primary; `projectAsk*` button |
| Wide cover | ProjectHeader | update | part of the strip layout |
| Before/after | Before and after | small | outlined frame, label chips at the top, visible focus ring for the range |
| Screens | Gallery | update | `captions`: normal · labels (label font, caps); `shape`: + phone frame; outlined card round each picture with outlined cards |
| Testimonial (project) | Reviews | – | the new cards layout with one review |
| Feature cards | Feature grid | update | `style`: + tint cards (number tag instead of icon; snap-scroll on phones); item `tint` |
| Stats (Dobie Dash) | Numbers | – | the band style |
| Callout card | Big statement | update | `style`: plain · card (tinted, outlined panel with label); `tint` |
| More like this | project page template | new (template) | three compact cards, same category first, then project order, never the current page; "All work →" beside the heading. Off unless `projectMore` |
| About hero + stickers | Hero | update | `imageStyle`: + circle (round portrait); `tag` and `badgeTitle` become tilted stickers on it |
| Tools chips | Logos and tools | update | `style`: + tinted tags (label font chips); item `tint` |
| Two testimonials | Reviews | – | cards layout, two reviews |
| Contact chat | Form | update | `display`: form · chat; `chatName`, `chatStatus`, `chatAvatar`; side column `side`: none · cards, with `sideHeading`, `sideText`, two side buttons, `nextSteps` (one per line, `Title. Text`), `sideNote` (with status dot). Forms get an optional `chatQuestion` per field |
| 404 | Hero on the `/_404` page | update | `tag` on centred layout = sticker above the heading; third button (`button3Label`, `button3Url`) |
| Header strip, current page, phone menu | SiteHeader | update | theme `headerStrip*`, `headerCurrent`, `headerButton`, `mobileMenu` |
| Footer + cookie panel | SiteFooter, SiteTracking | update | simple + dark already exist; cookie panel takes theme corners, outline and buttons |

## Chat form

- Asks a form's questions one at a time as bubbles, with `2 / 6` progress. Step breaks are ignored.
- Question text: the field's `chatQuestion` if set, else its label. `{firstName}` becomes the first word of the first short-answer question's answer.
- Enter sends (Shift+Enter for a new line on long answers); focus stays in the input. Email checked as you go, with the error said in a bubble.
- Pick-from-a-list questions show tinted tap chips; optional questions add a "Skip" chip.
- Sends through the existing endpoint (honeypot, timing, notifications, connections). Ends with the form's success message as a bubble.
- A form with a files question shows as a normal form (chat can't attach files).
- "Not a chat person? Use a normal form instead" swaps to the classic form; the choice is a real button. Message list is `aria-live="polite"`.

## Build order

0. Baseline: screenshots of two existing dev sites and the template pages, desktop and 390px.
1. Theme foundations: every SiteTheme addition except header and project ones, `cleanTheme`, `siteThemeVars`, the theme screen, the highlighter (parser, renderer, CMS buttons), outlined cards removing shadows, section tints. Unit tests.
2. Site frame: header strip, current-page marker, header button, tinted phone menu, cookie panel, the Closing section system page.
3. Home blocks: Hero (chat, circle, short, chips, third button), Numbers band, Services tint cards, Steps ruled, Image and text.
4. Work and projects: Projects outlined + counts + category tints, project strip header, More like this, Before/after, Gallery, Feature grid, Big statement card, Reviews cards, App cards, Logos tinted tags.
5. Contact: Form chat mode, side cards, `chatQuestion` in the form editor.
6. The Tea Break preset, the 404, a full regression against the phase 0 screenshots.
7. (After sign-off) danhorne on the dev database.

Each phase: build → `yarn typecheck` + `yarn test` → render on a dev client site at desktop and 390px → commit.
