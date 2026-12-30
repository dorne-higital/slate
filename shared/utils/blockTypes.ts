import { BOOKING_TOOLS } from './bookingTools'
import { TRUST_SERVICES } from './trustBadges'
import { SHOWCASE_ICONS } from './showcaseIcons'
import { cleanMediaCategory } from './portfolio'

/**
 * The block catalogue: every block type, its editable fields and starting content.
 * The editor builds its forms from this, and the server cleans every save against it,
 * so a block can only ever hold the fields listed here.
 *
 * Every block also gets the SECTION_FIELDS (background, spacing, fade-in, anchor) — see cleanBlocks.
 * New fields on an existing block must keep old pages working: components treat missing props as defaults.
 */
/** 'foodMenu' picks one of the site's food menus (empty = all); 'mediaCategory' one of its picture categories */
export type FieldKind = 'text' | 'textarea' | 'rich' | 'url' | 'image' | 'form' | 'select' | 'foodMenu' | 'mediaCategory'

export interface BlockField {
    key: string
    label: string
    kind: FieldKind
    help?: string
    max?: number
    /** For kind 'rich': headings and lists as well as bold, italics and links (else just those three) */
    full?: boolean
    /** For kind 'select': the choices; the first is the default */
    options?: { value: string, label: string }[]
    /** For kind 'text': offer the Highlight button (==words==). Heading fields get it anyway. */
    mark?: boolean
    /** Only shown in the editor when the site's theme has the highlighter on */
    needsHighlight?: boolean
    /** Only shown in the editor while another field (a select) has one of these values. Saved either way. */
    showIf?: { key: string, is: string[] }
    /** Only shown while this says yes, for rules showIf can't express. `v` reads a setting, with select defaults filled in. Saved either way. */
    showWhen?: (v: (key: string) => string) => boolean
}

export type BlockGroup = 'Headers' | 'Text and media' | 'What you offer' | 'Work and posts' | 'Events' | 'Reviews and people' | 'Get in touch'
/** The sections of the editor's block library, in order */
export const BLOCK_GROUPS: BlockGroup[] = ['Headers', 'Text and media', 'What you offer', 'Work and posts', 'Events', 'Reviews and people', 'Get in touch']

export interface BlockType {
    type: string
    name: string
    desc: string
    /** Section in the editor's block library */
    group: BlockGroup
    fields: BlockField[]
    /** For blocks holding a repeating list (services, reviews…), stored as props.items */
    items?: { label: string, fields: BlockField[], max: number }
    defaults: Record<string, unknown>
    /** Only offered in the library on pages of this kind (e.g. the Event header on event pages) */
    onlyOn?: 'event'
}

const opts = (...pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }))
const eyebrow: BlockField = { key: 'eyebrow', label: 'Label above the heading', kind: 'text', help: 'Optional. A short word or two, like “Recent work”.', max: 60 }
const heading: BlockField = { key: 'heading', label: 'Heading', kind: 'text', max: 160 }
const intro: BlockField = { key: 'intro', label: 'Intro', kind: 'rich', max: 900 }
const body: BlockField = { key: 'body', label: 'Text', kind: 'rich', full: true, max: 10000 }
const buttonLabel: BlockField = { key: 'buttonLabel', label: 'Button text', kind: 'text', help: 'Leave empty for no button.', max: 60 }
const buttonUrl: BlockField = { key: 'buttonUrl', label: 'Button goes to', kind: 'url', help: 'A page like /get-a-quote, or a full web address.', max: 500 }
const button2Label: BlockField = { key: 'button2Label', label: 'Second button text', kind: 'text', help: 'Optional, shown as an outline button.', max: 60 }
const button2Url: BlockField = { key: 'button2Url', label: 'Second button goes to', kind: 'url', max: 500 }
/** An item's colour from the theme's tints (Theme › Colours); Automatic takes the next one in turn */
const tintField: BlockField = { key: 'tint', label: 'Colour', kind: 'select', options: opts(['', 'Automatic (next tint in turn)'], ['tint1', 'Tint 1'], ['tint2', 'Tint 2'], ['tint3', 'Tint 3'], ['tint4', 'Tint 4'], ['white', 'White']) }
const image = (key = 'imageUrl', label = 'Image'): BlockField => ({ key, label, kind: 'image', help: 'Choose from your media library, or paste an image address.', max: 1000 })
/** Hero layouts with a picture */
const HERO_PHOTO_LAYOUTS = ['split', 'photo', 'half', 'card', 'stacked']
const alt = (key = 'imageAlt'): BlockField => ({ key, label: 'Describe the image', kind: 'text', help: 'For people using screen readers. Leave empty for decoration.', max: 200 })
// App blocks: store links set on the block, so each app can have its own
const storeLinkFields: BlockField[] = [
    { key: 'appStoreUrl', label: 'App Store link', kind: 'url', help: 'Optional. The app’s page on the App Store.', max: 500 },
    { key: 'googlePlayUrl', label: 'Google Play link', kind: 'url', help: 'Optional. The app’s page on Google Play.', max: 500 },
    { key: 'linkLabel', label: 'Other link text', kind: 'text', help: 'Optional, like “Play in your browser” or “Read more”.', max: 60 },
    { key: 'linkUrl', label: 'Other link goes to', kind: 'url', max: 500 }
]
const storeItemFields: BlockField[] = [
    image('iconUrl', 'Icon or logo'),
    { key: 'title', label: 'Name', kind: 'text', max: 80 },
    { key: 'subtitle', label: 'Small line under the name', kind: 'text', help: 'Optional, like “Puzzle game · iPhone and web”.', max: 80 },
    { key: 'text', label: 'Description', kind: 'rich', max: 600 },
    { key: 'points', label: 'Points', kind: 'textarea', help: 'Optional. One per line, shown with a tick.', max: 600 },
    ...storeLinkFields
]

// Showcase blocks: a picture frame, and buttons that can be app store badges
const frame: BlockField = { key: 'frame', label: 'Show pictures in', kind: 'select', options: opts(['photo', 'A photo frame'], ['plain', 'No frame'], ['browser', 'A browser window'], ['phone', 'A phone']) }
const buttonStyle: BlockField = { key: 'buttonStyle', label: 'Buttons', kind: 'select', options: opts(['buttons', 'Buttons'], ['stores', 'App Store and Google Play']), help: 'Store buttons use the links in Settings › App store links.' }
const qr: BlockField = { key: 'qr', label: 'QR code', kind: 'select', options: opts(['no', 'No'], ['yes', 'Show one on computers']), help: 'For store buttons it opens the right store on each phone; otherwise it opens the main button’s link.' }
const showcaseButtons = [buttonStyle, buttonLabel, buttonUrl, button2Label, button2Url, qr]
// Event blocks: which events, the button on each, and a "See all" link
const eventCategory: BlockField = { key: 'category', label: 'Only this category', kind: 'text', help: 'Leave empty for every event. Categories are set in Events.', max: 40 }
const eventButton: BlockField = { key: 'eventButton', label: 'Button on each event', kind: 'text', help: 'Goes to the event’s page, where people can register their interest. Leave empty for none.', max: 40 }
const eventPlaces: BlockField = { key: 'showPlaces', label: 'Places left', kind: 'select', options: opts(['show', 'Show, for events with places'], ['hide', 'Hide']) }
const eventCount: BlockField = { key: 'count', label: 'How many', kind: 'text', help: 'A number, or leave empty for all.', max: 3 }
const eventGroup = (first: 'event' | 'date'): BlockField => ({
    key: 'group', label: 'Repeating events', kind: 'select',
    options: first === 'event' ? opts(['event', 'Once, with the next date'], ['date', 'Once for every date']) : opts(['date', 'Once for every date'], ['event', 'Once, with the next date'])
})
const seeAllLabel: BlockField = { key: 'buttonLabel', label: 'Link to all events', kind: 'text', help: 'Like “See all events”. Leave empty for none.', max: 60 }
const seeAllUrl: BlockField = { key: 'buttonUrl', label: 'That link goes to', kind: 'url', help: 'Usually the page holding your calendar or timetable.', max: 500 }
const columns: BlockField = { key: 'columns', label: 'Columns', kind: 'select', options: opts(['3', '3'], ['2', '2'], ['4', '4']) }

/** On every block: how its section sits on the page */
export const SECTION_FIELDS: BlockField[] = [
    { key: 'sectionBg', label: 'Background', kind: 'select', options: opts(['', 'Page'], ['soft', 'Soft'], ['dark', 'Dark'], ['primary', 'Main colour'], ['accent', 'Accent colour'], ['tint1', 'Tint 1'], ['tint2', 'Tint 2'], ['tint3', 'Tint 3'], ['tint4', 'Tint 4']) },
    { key: 'sectionSpace', label: 'Space above and below', kind: 'select', options: opts(['', 'Normal'], ['compact', 'Less'], ['roomy', 'More'], ['none', 'None']) },
    { key: 'sectionReveal', label: 'Fade in when scrolled to', kind: 'select', options: opts(['', 'No'], ['fade', 'Yes']) },
    { key: 'sectionMark', label: 'Highlighter colour', kind: 'select', needsHighlight: true, help: 'For ==highlighted words== in this section. Tints are set in Theme › Colours.', options: opts(['', 'Theme colour'], ['tint1', 'Tint 1'], ['tint2', 'Tint 2'], ['tint3', 'Tint 3'], ['tint4', 'Tint 4']) },
    { key: 'sectionAnchor', label: 'Link name', kind: 'text', help: 'Optional. Lets menus link straight here, e.g. “pricing” → /#pricing.', max: 40 }
]

export const BLOCK_TYPES: BlockType[] = [
    {
        type: 'hero',
        group: 'Headers',
        name: 'Hero',
        desc: 'Big heading at the top of a page, with buttons and an optional picture',
        fields: [
            { key: 'layout', label: 'Layout', kind: 'select', options: opts(['left', 'Words on the left'], ['split', 'Words and picture side by side'], ['centred', 'Centred'], ['banner', 'Coloured band (page header)'], ['photo', 'Words over a full-width photo'], ['chat', 'Words, with a chat preview on the right'], ['half', 'Half photo, half words'], ['card', 'Words in a card over a photo'], ['stacked', 'Heading, then a wide photo']) },
            eyebrow, heading, { key: 'text', label: 'Text', kind: 'rich', max: 900 }, buttonLabel, buttonUrl, button2Label, button2Url,
            { key: 'button3Label', label: 'Third button text', kind: 'text', help: 'Optional, shown as a dark button.', max: 60 },
            { key: 'button3Url', label: 'Third button goes to', kind: 'url', max: 500 },
            { key: 'chips', label: 'Tags under the buttons', kind: 'textarea', max: 300, help: 'Optional. One per line, like “New builds”.' },
            { key: 'chipStyle', label: 'Tag style', kind: 'select', options: opts(['tints', 'Pills in your tints'], ['outline', 'Outlined pills'], ['solid', 'Pills in the main colour'], ['ticks', 'Ticks, no pills'], ['dots', 'Words with dots between']), help: 'Tints are set in Theme › Colours.', showWhen: v => !!v('chips').trim() },
            { key: 'chatName', label: 'Name in the chat preview', kind: 'text', max: 60, help: 'e.g. Dan Horne', showIf: { key: 'layout', is: ['chat'] } },
            { key: 'chatStatus', label: 'Words under the name', kind: 'text', max: 80, help: 'e.g. Usually replies the same day', showIf: { key: 'layout', is: ['chat'] } },
            { ...image('chatAvatar', 'Photo beside the name (optional)'), showIf: { key: 'layout', is: ['chat'] } },
            { key: 'chatMessages', label: 'Messages', kind: 'textarea', max: 600, help: 'One message per line, shown as chat bubbles.', showIf: { key: 'layout', is: ['chat'] } },
            { key: 'chatReplies', label: 'Quick replies', kind: 'textarea', max: 400, help: 'One per line, as words | where they go, like “A new website | /contact”.', showIf: { key: 'layout', is: ['chat'] } },
            { ...image('imageUrl', 'Picture'), showIf: { key: 'layout', is: HERO_PHOTO_LAYOUTS } }, { ...alt(), showIf: { key: 'layout', is: HERO_PHOTO_LAYOUTS } },
            { key: 'imageStyle', label: 'Picture style', kind: 'select', options: opts(['plain', 'As it is'], ['rounded', 'Rounded photo, filling a tall frame'], ['circle', 'Round portrait, with stickers']), help: 'Rounded suits a portrait or a photo. Round shows the tag and badge as stickers on it.', showIf: { key: 'layout', is: ['split'] } },
            { key: 'side', label: 'Picture side', kind: 'select', options: opts(['right', 'On the right'], ['left', 'On the left']), showIf: { key: 'layout', is: ['split', 'half'] } },
            { key: 'cardSide', label: 'Where the card sits', kind: 'select', options: opts(['left', 'On the left'], ['centre', 'In the middle'], ['right', 'On the right']), showIf: { key: 'layout', is: ['card'] } },
            { key: 'panel', label: 'Colour behind the words', kind: 'select', options: opts(['soft', 'Soft'], ['page', 'Page colour'], ['primary', 'Main colour'], ['dark', 'Dark']), showIf: { key: 'layout', is: ['half', 'card'] } },
            { key: 'badgeTitle', label: 'Badge on the picture', kind: 'text', help: 'Optional. A short fact on a white card at the bottom left of the picture, like “7+ years”.', max: 30, showWhen: v => v('layout') === 'split' && ['rounded', 'circle'].includes(v('imageStyle')) },
            { key: 'badgeText', label: 'Badge small print', kind: 'text', help: 'Under the badge, like “building for the web”.', max: 50, showWhen: v => v('layout') === 'split' && v('imageStyle') === 'rounded' },
            { key: 'tag', label: 'Tag on the picture', kind: 'text', help: 'Optional. A dark pill at the top right of a rounded photo, like a place name. A sticker on a round portrait or a chat preview.', max: 30, showWhen: v => v('layout') === 'chat' || (v('layout') === 'split' && ['rounded', 'circle'].includes(v('imageStyle'))) },
            { key: 'sticker', label: 'Sticker above the heading', kind: 'text', max: 30, help: 'Optional. A short word on a tinted sticker, like “404”.', showIf: { key: 'layout', is: ['centred'] } },
            { key: 'slides', label: 'Slideshow', kind: 'mediaCategory', max: 40, help: 'Optional. Fades through the pictures in this Media category behind the words, starting with the picture above.', showIf: { key: 'layout', is: ['photo'] } },
            { key: 'shade', label: 'Overlay strength', kind: 'select', options: opts(['medium', 'Some'], ['none', 'None'], ['light', 'A little'], ['dark', 'A lot'], ['heavy', 'Very strong']), help: 'A stronger overlay makes the words easier to read.', showIf: { key: 'layout', is: ['photo'] } },
            { key: 'overlay', label: 'Overlay colour', kind: 'select', options: opts(['black', 'Black'], ['dark', 'Dark colour'], ['primary', 'Main colour'], ['accent', 'Accent colour'], ['light', 'Light (page colour), with dark words']), showIf: { key: 'layout', is: ['photo'] } },
            { key: 'overlayStyle', label: 'Overlay covers', kind: 'select', options: opts(['even', 'The whole photo evenly'], ['middle', 'Mostly behind the words'], ['bottom', 'Mostly the bottom'], ['left', 'The left, fading out to the right (words on the left)']), showIf: { key: 'layout', is: ['photo'] } },
            { key: 'inset', label: 'Space around the photo', kind: 'select', options: opts(['none', 'None, edge to edge'], ['small', 'A little'], ['large', 'More']), help: 'A gap around the photo, so it sits on the page like a framed picture.', showIf: { key: 'layout', is: ['photo', 'card'] } },
            { key: 'height', label: 'Height', kind: 'select', options: opts(['normal', 'Normal'], ['tall', 'Tall'], ['screen', 'Fill the screen'], ['short', 'Short, for an intro at the top of a page']) },
            { key: 'shape', label: 'Bottom edge', kind: 'select', options: opts(['', 'Straight'], ['point', 'Pointed (a V)'], ['slant', 'Slanted']), showIf: { key: 'layout', is: ['banner', 'photo', 'card'] } }
        ],
        defaults: { layout: 'left', eyebrow: '', heading: 'Your headline here', text: 'One or two sentences about what you do and who for.', buttonLabel: 'Get in touch', buttonUrl: '', button2Label: '', button2Url: '', imageUrl: '', imageAlt: '', imageStyle: 'plain', badgeTitle: '', badgeText: '', tag: '', shade: 'medium', overlay: 'black', overlayStyle: 'even', inset: 'none', height: 'normal', shape: '', button3Label: '', button3Url: '', chips: '', chatName: '', chatStatus: '', chatAvatar: '', chatMessages: '', chatReplies: '', sticker: '', chipStyle: 'tints', side: 'right', cardSide: 'left', panel: 'soft' }
    },
    {
        type: 'cta',
        group: 'Get in touch',
        name: 'Call to action',
        desc: 'A band that asks people to get in touch',
        fields: [{ key: 'style', label: 'Style', kind: 'select', options: opts(['band', 'Dark band'], ['card', 'Card'], ['plain', 'Plain'], ['row', 'Words on the left, button on the right'], ['colourCard', 'Main colour card, button on the right'], ['split', 'Dark band, big heading left, buttons right']) }, eyebrow, heading, { key: 'text', label: 'Text', kind: 'rich', max: 600 }, buttonLabel, buttonUrl, button2Label, button2Url],
        defaults: { style: 'band', eyebrow: '', heading: 'Ready to start?', text: '', buttonLabel: 'Get in touch', buttonUrl: '', button2Label: '', button2Url: '' }
    },
    {
        type: 'marquee',
        group: 'Headers',
        name: 'Scrolling band',
        desc: 'Words that slowly scroll across the page',
        fields: [{ key: 'size', label: 'Size', kind: 'select', options: opts(['large', 'Large'], ['small', 'Small']) }, { key: 'speed', label: 'Speed', kind: 'select', options: opts(['normal', 'Normal'], ['slow', 'Slow'], ['fast', 'Fast']) }],
        items: { label: 'Word', max: 16, fields: [{ key: 'text', label: 'Words', kind: 'text', max: 60 }] },
        defaults: { size: 'large', speed: 'normal', items: [{ text: 'Web design' }, { text: 'Development' }, { text: 'Hosting' }, { text: 'Support' }] }
    },

    {
        type: 'showcase',
        group: 'Headers',
        name: 'Showcase hero',
        desc: 'Big heading with your pictures in a phone, browser or photo frame, buttons or store badges',
        fields: [
            { key: 'layout', label: 'Layout', kind: 'select', options: opts(['split', 'Words and picture side by side'], ['centred', 'Centred, pictures below'], ['band', 'Coloured band, tilted pictures']) },
            { key: 'height', label: 'Height', kind: 'select', options: opts(['auto', 'Fit the content'], ['screen', 'Fill the screen']), help: 'Fill the screen makes it at least as tall as the visitor’s screen.' },
            frame, image('logoUrl', 'Small logo or app icon (optional)'), eyebrow, heading, { key: 'text', label: 'Text', kind: 'rich', max: 900 },
            ...showcaseButtons,
            { key: 'rating', label: 'Star rating (optional)', kind: 'text', help: 'e.g. 4.8. Only use a real figure.', max: 4 },
            { key: 'ratingText', label: 'Next to the stars', kind: 'text', help: 'e.g. from 1,200 App Store reviews', max: 80 },
            image('imageUrl', 'Main picture'), alt(),
            image('image2Url', 'Second picture (centred and band layouts)'), image('image3Url', 'Third picture (centred layout)')
        ],
        defaults: { layout: 'split', height: 'auto', frame: 'photo', logoUrl: '', eyebrow: '', heading: 'Your big promise in a few words', text: 'One or two lines on what it is and who it’s for.', buttonStyle: 'buttons', buttonLabel: 'Get started', buttonUrl: '', button2Label: '', button2Url: '', qr: 'no', rating: '', ratingText: '', imageUrl: '', imageAlt: '', image2Url: '', image3Url: '' }
    },
    {
        type: 'buttonRow',
        group: 'Get in touch',
        name: 'Buttons',
        desc: 'A short heading with buttons or store badges, and an optional QR code',
        fields: [{ key: 'align', label: 'Align', kind: 'select', options: opts(['centre', 'Centre'], ['left', 'Left']) }, eyebrow, heading, { key: 'text', label: 'Text', kind: 'rich', max: 600 }, ...showcaseButtons],
        defaults: { align: 'centre', eyebrow: '', heading: 'Get the app', text: '', buttonStyle: 'stores', buttonLabel: '', buttonUrl: '', button2Label: '', button2Url: '', qr: 'yes' }
    },
    {
        type: 'carousel',
        group: 'Text and media',
        name: 'Picture carousel',
        desc: 'Screens or photos to swipe through, each with a caption',
        fields: [eyebrow, heading, intro, frame, { key: 'size', label: 'Pictures in view', kind: 'select', options: opts(['large', 'Large, one or two at a time'], ['2', '2 in a row'], ['3', '3 in a row'], ['4', '4 in a row'], ['5', '5 in a row'], ['6', '6 in a row']), help: 'A set number in a row shows photos as squares, like a gallery. Phones show 2 at most.' }, { ...buttonLabel, help: 'Optional. Shown beside the arrows, like “See all our work”.' }, buttonUrl],
        items: { label: 'Picture', max: 12, fields: [image('imageUrl', 'Picture'), alt(), { key: 'title', label: 'Caption', kind: 'text', max: 80 }, { key: 'text', label: 'More about it (optional)', kind: 'text', max: 160 }, { key: 'url', label: 'Goes to (optional)', kind: 'url', help: 'Makes the picture a link: a page on your site, like /work, or a full web address, like a site you built.', max: 500 }] },
        defaults: { eyebrow: '', heading: 'Take a look', intro: '', frame: 'photo', buttonLabel: '', buttonUrl: '', items: [{ imageUrl: '', imageAlt: '', title: 'First screen', text: '', url: '' }, { imageUrl: '', imageAlt: '', title: 'Second screen', text: '', url: '' }, { imageUrl: '', imageAlt: '', title: 'Third screen', text: '', url: '' }] }
    },
    {
        type: 'featureRows',
        group: 'What you offer',
        name: 'Feature rows',
        desc: 'A picture and words for each feature, swapping sides as you scroll',
        fields: [frame, { key: 'firstSide', label: 'First picture on the', kind: 'select', options: opts(['left', 'Left'], ['right', 'Right']) }],
        items: { label: 'Feature', max: 8, fields: [{ key: 'label', label: 'Label above the heading', kind: 'text', max: 60 }, { key: 'title', label: 'Heading', kind: 'text', max: 120 }, { key: 'text', label: 'Text', kind: 'rich', max: 1200 }, { key: 'ticks', label: 'Tick list', kind: 'textarea', help: 'Optional. One point per line.', max: 1000 }, image('imageUrl', 'Picture'), alt(), { key: 'buttonLabel', label: 'Button text (optional)', kind: 'text', max: 60 }, { key: 'buttonUrl', label: 'Button goes to', kind: 'url', max: 500 }] },
        defaults: { frame: 'photo', firstSide: 'left', items: [{ label: '', title: 'What the first feature does', text: 'A couple of lines on why it matters.', ticks: '', imageUrl: '', imageAlt: '', buttonLabel: '', buttonUrl: '' }, { label: '', title: 'What the second feature does', text: 'A couple of lines on why it matters.', ticks: '', imageUrl: '', imageAlt: '', buttonLabel: '', buttonUrl: '' }] }
    },
    {
        type: 'featureGrid',
        group: 'What you offer',
        name: 'Feature grid',
        desc: 'Features as cards with an icon each',
        fields: [eyebrow, heading, intro, { key: 'columns', label: 'Columns', kind: 'select', options: opts(['3', '3'], ['2', '2'], ['4', '4']) }, { key: 'style', label: 'Style', kind: 'select', options: opts(['cards', 'Cards'], ['plain', 'Plain, no cards'], ['tiles', 'Rounded cards, each icon on its own colour'], ['tints', 'Tint cards, numbered instead of an icon']), help: 'Colour icons take the main colour, the accent, a pale teal and white in turn. Tint cards take your tints (Theme › Colours) and scroll sideways on phones.' }],
        items: { label: 'Feature', max: 12, fields: [{ key: 'icon', label: 'Icon', kind: 'select', options: SHOWCASE_ICONS.map(i => ({ value: i.key, label: i.label })) }, { key: 'title', label: 'Name', kind: 'text', max: 80 }, { key: 'text', label: 'Description', kind: 'rich', max: 450 }, { ...tintField, help: 'For tint cards.' }] },
        defaults: { eyebrow: '', heading: 'Everything you need', intro: '', columns: '3', style: 'cards', items: [{ icon: 'bolt', title: 'Fast', text: 'A line about it.' }, { icon: 'heart', title: 'Friendly', text: 'A line about it.' }, { icon: 'shield', title: 'Safe', text: 'A line about it.' }] }
    },
    {
        type: 'appCards',
        group: 'What you offer',
        name: 'App cards',
        desc: 'A card for each app or product, with its icon, a few points and its own store links',
        fields: [
            eyebrow, heading, intro,
            { key: 'columns', label: 'Columns', kind: 'select', options: opts(['2', '2'], ['3', '3'], ['1', '1']) },
            { key: 'style', label: 'Cards', kind: 'select', options: opts(['tinted', 'Soft colours, a different one per card'], ['plain', 'Light grey'], ['outline', 'Outlined'], ['tints', 'Your tints, with a phone screenshot']), help: 'Your tints come from Theme › Colours. The small line under the name shows as a chip.' }
        ],
        items: { label: 'App', max: 9, fields: [...storeItemFields, { ...image('screenUrl', 'Phone screenshot (optional)'), help: 'For your tints style: shown in a phone frame, tilted a little.' }, alt('screenAlt'), { ...tintField, help: 'For your tints style.' }] },
        defaults: {
            eyebrow: '', heading: 'Our apps', intro: '', columns: '2', style: 'tinted',
            items: [
                { iconUrl: '', title: 'First app', subtitle: 'Game · iPhone and Android', text: 'A line or two about what it does and who it’s for.', points: 'What makes it good\nAnother reason to try it', appStoreUrl: '', googlePlayUrl: '', linkLabel: '', linkUrl: '' },
                { iconUrl: '', title: 'Second app', subtitle: 'Tool · iPhone', text: 'A line or two about what it does and who it’s for.', points: 'What makes it good\nAnother reason to try it', appStoreUrl: '', googlePlayUrl: '', linkLabel: '', linkUrl: '' }
            ]
        }
    },
    {
        type: 'appSpotlight',
        group: 'What you offer',
        name: 'App spotlight',
        desc: 'One app or product with its store links, three screens on a coloured panel and key points with icons',
        fields: [
            image('iconUrl', 'Icon or logo'), heading, { key: 'text', label: 'Text', kind: 'rich', max: 600 },
            ...storeLinkFields,
            { key: 'frame', label: 'Show the screens as', kind: 'select', options: opts(['phone', 'Phones, cut off at the bottom of the panel'], ['picture', 'Rounded pictures']) },
            { key: 'panel', label: 'Panel behind the screens', kind: 'select', options: opts(['soft', 'Soft colour'], ['accent', 'Accent colour'], ['none', 'None']) },
            image('imageUrl', 'First screen'), alt('imageAlt'), image('image2Url', 'Middle screen (shown bigger)'), alt('image2Alt'), image('image3Url', 'Last screen'), alt('image3Alt')
        ],
        items: { label: 'Key point', max: 8, fields: [{ key: 'icon', label: 'Icon', kind: 'select', options: SHOWCASE_ICONS.map(i => ({ value: i.key, label: i.label })) }, { key: 'title', label: 'Heading', kind: 'text', max: 80 }, { key: 'text', label: 'A short line', kind: 'text', max: 200 }] },
        defaults: {
            iconUrl: '', heading: 'Your app', text: 'One or two lines on what it does and who it’s for.', appStoreUrl: '', googlePlayUrl: '', linkLabel: '', linkUrl: '', frame: 'phone', panel: 'soft',
            imageUrl: '', imageAlt: '', image2Url: '', image2Alt: '', image3Url: '', image3Alt: '',
            items: [{ icon: 'bolt', title: 'Quick to start', text: 'A short line about it.' }, { icon: 'heart', title: 'Easy to love', text: 'A short line about it.' }, { icon: 'shield', title: 'Safe', text: 'A short line about it.' }, { icon: 'star', title: 'Free to try', text: 'A short line about it.' }]
        }
    },
    {
        type: 'showcaseCta',
        group: 'Get in touch',
        name: 'Call to action with picture',
        desc: 'A coloured panel with buttons or store badges and a picture peeking up',
        fields: [eyebrow, heading, { key: 'text', label: 'Text', kind: 'rich', max: 600 }, ...showcaseButtons, frame, image('imageUrl', 'Picture'), alt()],
        defaults: { eyebrow: '', heading: 'Ready to get started?', text: 'One line that gives one last reason to act now.', buttonStyle: 'buttons', buttonLabel: 'Get started', buttonUrl: '', button2Label: '', button2Url: '', qr: 'no', frame: 'photo', imageUrl: '', imageAlt: '' }
    },

    {
        type: 'text',
        group: 'Text and media',
        name: 'Text',
        desc: 'Paragraphs with a heading',
        fields: [{ key: 'align', label: 'Align', kind: 'select', options: opts(['left', 'Left'], ['centre', 'Centre']) }, { key: 'size', label: 'Text size', kind: 'select', options: opts(['normal', 'Normal'], ['large', 'Large, in the heading font']) }, eyebrow, heading, body],
        defaults: { align: 'left', size: 'normal', eyebrow: '', heading: 'About us', body: 'Write a few paragraphs here.' }
    },
    {
        type: 'imageText',
        group: 'Text and media',
        name: 'Image and text',
        desc: 'A picture beside some words, with an optional tick list and button',
        fields: [
            { key: 'imageSide', label: 'Picture on the', kind: 'select', options: opts(['left', 'Left'], ['right', 'Right']) },
            { key: 'imageStyle', label: 'Picture style', kind: 'select', options: opts(['plain', 'Plain'], ['card', 'In a card with a shadow'], ['tilted', 'Tilted, like a screenshot'], ['round', 'Round']) },
            { key: 'textAlign', label: 'Line up the words', kind: 'select', options: opts(['left', 'On the left'], ['right', 'On the right (next to a picture on the right)']) },
            { key: 'buttonStyle', label: 'Button looks like', kind: 'select', options: opts(['button', 'A button'], ['link', 'An underlined link']) },
            eyebrow, heading, body,
            { key: 'ticks', label: 'Tick list', kind: 'textarea', help: 'Optional. One point per line.', max: 1500 },
            buttonLabel, buttonUrl, image(), alt()
        ],
        defaults: { imageSide: 'left', imageStyle: 'plain', eyebrow: '', heading: 'How we work', body: 'Tell people what it’s like to work with you.', ticks: '', buttonLabel: '', buttonUrl: '', imageUrl: '', imageAlt: '' }
    },
    {
        type: 'quote',
        group: 'Text and media',
        name: 'Big statement',
        desc: 'One sentence, set large, to make a point',
        fields: [eyebrow, { key: 'text', label: 'Statement', kind: 'textarea', max: 300 }, { key: 'byline', label: 'Who said it', kind: 'text', help: 'Optional.', max: 100 }, { key: 'style', label: 'Style', kind: 'select', options: opts(['plain', 'Plain, big words'], ['card', 'On a tinted card, label at the top']) }, { ...tintField, label: 'Card colour', showIf: { key: 'style', is: ['card'] } }],
        defaults: { eyebrow: '', text: 'Good websites don’t need to be complicated. They need to work.', byline: '', style: 'plain', tint: '' }
    },
    {
        type: 'details',
        group: 'Text and media',
        name: 'Details list',
        desc: 'Labels and values, like Year: 2025 or Platform: iPhone',
        fields: [eyebrow, heading, { key: 'layout', label: 'Layout', kind: 'select', options: opts(['row', 'In a row'], ['list', 'Stacked list']) }],
        items: { label: 'Detail', max: 12, fields: [{ key: 'label', label: 'Label', kind: 'text', max: 40 }, { key: 'value', label: 'Value', kind: 'text', max: 120 }, { key: 'url', label: 'Links to (optional)', kind: 'url', max: 500 }] },
        defaults: { eyebrow: '', heading: '', layout: 'row', items: [{ label: 'Year', value: '2025', url: '' }, { label: 'Type', value: 'New build', url: '' }, { label: 'Status', value: 'Live', url: '' }] }
    },

    {
        type: 'projects',
        group: 'Work and posts',
        name: 'Projects',
        desc: 'Your projects as cards, with category filters',
        fields: [
            eyebrow, heading, intro,
            { key: 'layout', label: 'Layout', kind: 'select', options: opts(['grid', 'Grid of cards'], ['rows', 'Big rows, alternating sides'], ['carousel', 'Carousel']) },
            { key: 'cards', label: 'Cards', kind: 'select', options: opts(['plain', 'White, category on the picture'], ['tinted', 'Very rounded, a soft colour behind each picture, category above the name'], ['outlined', 'Outlined, picture inset, category chip and year']), help: 'For the grid and carousel. Soft colours take pale teal, yellow and lilac in turn. Outlined colours each category with one of your tints (Theme › Colours).' },
            { key: 'filters', label: 'Category filters', kind: 'select', options: opts(['show', 'Show'], ['hide', 'Hide']) },
            { key: 'counts', label: 'Numbers on the filters', kind: 'select', options: opts(['hide', 'Hide'], ['show', 'Show how many in each, like “Redesign 3”']) },
            { key: 'which', label: 'Which projects', kind: 'select', options: opts(['all', 'All'], ['featured', 'Only featured ones']) },
            { key: 'count', label: 'How many', kind: 'text', help: 'A number, or leave empty for all.', max: 3 },
            buttonLabel, buttonUrl
        ],
        defaults: { eyebrow: 'Recent work', heading: 'Some of my latest work', intro: '', layout: 'grid', cards: 'plain', filters: 'show', which: 'all', count: '', buttonLabel: '', buttonUrl: '', counts: 'hide' }
    },
    {
        type: 'eventList',
        group: 'Events',
        name: 'Upcoming events',
        desc: 'Your next events as a list: date, name, time, price and places left',
        fields: [eyebrow, heading, intro, eventCategory, eventGroup('date'), eventCount, eventPlaces, eventButton, seeAllLabel, seeAllUrl],
        defaults: { eyebrow: 'What’s on', heading: 'Upcoming events', intro: '', category: '', group: 'date', count: '5', showPlaces: 'show', eventButton: 'Find out more', buttonLabel: '', buttonUrl: '' }
    },
    {
        type: 'eventCards',
        group: 'Events',
        name: 'Event cards',
        desc: 'Events as cards with their picture, with category filters',
        fields: [eyebrow, heading, intro, eventCategory, eventGroup('event'), { key: 'filters', label: 'Category filters', kind: 'select', options: opts(['show', 'Show'], ['hide', 'Hide']) }, columns, eventCount, eventPlaces, eventButton, seeAllLabel, seeAllUrl],
        defaults: { eyebrow: 'Events', heading: 'Coming up', intro: '', category: '', group: 'event', filters: 'show', columns: '3', count: '6', showPlaces: 'show', eventButton: 'Find out more', buttonLabel: '', buttonUrl: '' }
    },
    {
        type: 'eventHeader',
        group: 'Events',
        name: 'Event header',
        desc: 'The top of an event page: its name, when and where, price, places and a button down to the form',
        onlyOn: 'event',
        fields: [
            { key: 'style', label: 'Style', kind: 'select', help: 'The picture comes from the event in Events. Styles with a picture fall back to Words only when there isn’t one.', options: opts(['split', 'Words beside the picture'], ['overlay', 'Words over the picture'], ['card', 'Picture across the top, details in a card'], ['centred', 'Centred, no picture']) },
            { key: 'showCategory', label: 'Category above the name', kind: 'select', options: opts(['show', 'Show'], ['hide', 'Hide']) },
            { key: 'showSummary', label: 'Short description', kind: 'select', options: opts(['show', 'Show'], ['hide', 'Hide']) },
            { key: 'showWhen', label: 'When it runs', kind: 'select', options: opts(['show', 'Show'], ['hide', 'Hide']) },
            { key: 'showNext', label: 'Next date', kind: 'select', options: opts(['show', 'Show'], ['hide', 'Hide']), help: 'Only for repeating events.' },
            { key: 'showWhere', label: 'Where', kind: 'select', options: opts(['show', 'Show'], ['hide', 'Hide']) },
            { key: 'showPrice', label: 'Price', kind: 'select', options: opts(['show', 'Show'], ['hide', 'Hide']) },
            { key: 'showWho', label: 'Who it’s for', kind: 'select', options: opts(['show', 'Show'], ['hide', 'Hide']) },
            { key: 'showPlaces', label: 'Places', kind: 'select', options: opts(['show', 'Show'], ['hide', 'Hide']), help: 'Only for events with places.' },
            { key: 'factsLayout', label: 'Details as', kind: 'select', options: opts(['grid', 'Two columns'], ['list', 'One list'], ['chips', 'A row of chips']) },
            { key: 'buttonLabel', label: 'Button text', kind: 'text', help: 'Goes down to the form on this page. Leave empty for no button.', max: 60 },
            { key: 'showBack', label: 'All events link', kind: 'select', options: opts(['show', 'Show'], ['hide', 'Hide']) }
        ],
        defaults: { style: 'split', showCategory: 'show', showSummary: 'show', showWhen: 'show', showNext: 'show', showWhere: 'show', showPrice: 'show', showWho: 'show', showPlaces: 'show', showBack: 'show', buttonLabel: 'Register your interest', factsLayout: 'grid' }
    },
    {
        type: 'eventFeatured',
        group: 'Events',
        name: 'Featured event',
        desc: 'One event, big: its date, details and a button',
        fields: [
            { key: 'which', label: 'Which event', kind: 'select', options: opts(['next', 'The next one'], ['featured', 'The next featured one (ticked in Events)']) },
            eventCategory, eyebrow, eventPlaces, eventButton,
            { key: 'emptyText', label: 'When there’s nothing coming up', kind: 'text', help: 'Leave empty to hide the block.', max: 160 }
        ],
        defaults: { which: 'next', category: '', eyebrow: 'Next event', showPlaces: 'show', eventButton: 'Find out more', emptyText: 'No events right now. Check back soon.' }
    },
    {
        type: 'eventCalendar',
        group: 'Events',
        name: 'Events calendar',
        desc: 'A month calendar: days with events are marked, and picking one shows what’s on',
        fields: [eyebrow, heading, intro, eventCategory, eventPlaces, eventButton],
        defaults: { eyebrow: 'Calendar', heading: 'Pick a day', intro: '', category: '', showPlaces: 'show', eventButton: 'Find out more' }
    },
    {
        type: 'eventTimetable',
        group: 'Events',
        name: 'Weekly timetable',
        desc: 'A week of sessions, a column for each day. Good for classes and repeating sessions',
        fields: [
            eyebrow, heading, intro, eventCategory,
            { key: 'emptyDays', label: 'Days with nothing on', kind: 'select', options: opts(['show', 'Show as closed'], ['hide', 'Leave out']) },
            eventPlaces
        ],
        defaults: { eyebrow: 'Timetable', heading: 'This week’s sessions', intro: '', category: '', emptyDays: 'show', showPlaces: 'show' }
    },
    {
        type: 'portfolio',
        group: 'Work and posts',
        name: 'Portfolio',
        desc: 'Your favourite pictures, or one category, from Media. New work shows up by itself',
        fields: [
            eyebrow, heading, intro,
            { key: 'source', label: 'Show', kind: 'select', options: opts(['favourites', 'Your favourites (starred in Media)'], ['category', 'One category'], ['all', 'Every category, with filters']) },
            { key: 'category', label: 'Category', kind: 'mediaCategory', help: 'Used when Show is “One category”.', max: 40 },
            { key: 'onlyFavourites', label: 'In that category, show', kind: 'select', options: opts(['no', 'Every picture'], ['yes', 'Only the favourites']) },
            { key: 'layout', label: 'Layout', kind: 'select', options: opts(['masonry', 'Masonry (pictures as uploaded)'], ['square', 'Even grid of squares'], ['wide', 'Even grid, wide pictures']) },
            columns,
            { key: 'gap', label: 'Space between pictures', kind: 'select', options: opts(['normal', 'Normal'], ['tight', 'Tight']) },
            { key: 'width', label: 'Width', kind: 'select', options: opts(['wide', 'Full width'], ['narrow', 'Narrower']) },
            { key: 'filters', label: 'Category buttons', kind: 'select', options: opts(['show', 'Show (for every category)'], ['hide', 'Hide']) },
            { key: 'captions', label: 'Captions', kind: 'select', options: opts(['no', 'None'], ['yes', 'Show each picture’s description']) },
            { key: 'count', label: 'How many', kind: 'text', help: 'A number, or leave empty for all.', max: 3 },
            buttonLabel, buttonUrl
        ],
        defaults: { eyebrow: '', heading: 'Selected work', intro: '', source: 'favourites', category: '', onlyFavourites: 'no', layout: 'masonry', columns: '3', captions: 'no', count: '', buttonLabel: '', buttonUrl: '' }
    },
    {
        type: 'gallery',
        group: 'Work and posts',
        name: 'Gallery',
        desc: 'Images in a grid; click one to see it large',
        fields: [eyebrow, heading, columns, { key: 'shape', label: 'Image shape', kind: 'select', options: opts(['natural', 'As uploaded'], ['square', 'Square'], ['wide', 'Wide (16:10)'], ['phone', 'Tall (phone screenshots)'], ['phoneFrame', 'Phone screenshots in a phone frame']) }, { key: 'captions', label: 'Captions', kind: 'select', options: opts(['normal', 'Normal'], ['labels', 'Small capitals, in the labels font']) }],
        items: { label: 'Image', max: 40, fields: [image('url', 'Image'), alt('alt'), { key: 'caption', label: 'Caption', kind: 'text', max: 160 }] },
        defaults: { eyebrow: '', heading: '', columns: '3', shape: 'natural', captions: 'normal', items: [] }
    },
    {
        type: 'beforeAfter',
        group: 'Work and posts',
        name: 'Before and after',
        desc: 'Drag a slider to compare two pictures',
        fields: [eyebrow, heading, image('before', 'Before'), image('after', 'After'), { key: 'beforeLabel', label: 'Before label', kind: 'text', max: 30 }, { key: 'afterLabel', label: 'After label', kind: 'text', max: 30 }, { key: 'labelStyle', label: 'Labels', kind: 'select', options: opts(['dark', 'Dark pills at the bottom'], ['chips', 'Tinted chips at the top']) }],
        defaults: { eyebrow: '', heading: '', before: '', after: '', beforeLabel: 'Before', afterLabel: 'After', labelStyle: 'dark' }
    },

    {
        type: 'foodMenu',
        group: 'What you offer',
        name: 'Food and drink menu',
        desc: 'A menu from Food & drink, with prices, allergens and tabs for each menu',
        fields: [
            eyebrow, heading, intro,
            { key: 'menuId', label: 'Menu', kind: 'foodMenu' },
            { key: 'layout', label: 'Layout', kind: 'select', options: opts(['one', 'One column'], ['two', 'Two columns on big screens']) },
            { key: 'allergens', label: 'Allergens and diet labels', kind: 'select', options: opts(['show', 'Show on each item, with a key'], ['hide', 'Hide']) },
            { key: 'pictures', label: 'Item pictures', kind: 'select', options: opts(['hide', 'Hide'], ['show', 'Show']) }
        ],
        defaults: { eyebrow: '', heading: 'Our menu', intro: '', menuId: '', layout: 'one', allergens: 'show', pictures: 'hide' }
    },
    {
        type: 'pictureLinks',
        group: 'What you offer',
        name: 'Picture links',
        desc: 'Big photos with a name on each, linking to a page',
        fields: [
            eyebrow, heading, intro,
            { key: 'columns', label: 'Columns', kind: 'select', options: opts(['2', '2'], ['3', '3'], ['4', '4']) },
            { key: 'shape', label: 'Picture shape', kind: 'select', options: opts(['wide', 'Wide (3:2)'], ['square', 'Square'], ['tall', 'Tall (4:5)'], ['banner', 'Very wide (2:1)']) },
            { key: 'labels', label: 'Names', kind: 'select', options: opts(['band', 'On a strip along the bottom'], ['centre', 'In the middle of the picture'], ['below', 'Under the picture']) },
            { key: 'align', label: 'Line up the names', kind: 'select', options: opts(['right', 'On the right'], ['left', 'On the left'], ['centre', 'In the middle']) }
        ],
        items: { label: 'Picture', max: 12, fields: [image('imageUrl', 'Picture'), alt(), { key: 'title', label: 'Name', kind: 'text', max: 80 }, { key: 'text', label: 'A short line (optional)', kind: 'text', max: 160 }, { key: 'url', label: 'Goes to', kind: 'url', help: 'A page on your site, like /treatments, or a full web address.', max: 500 }] },
        defaults: { eyebrow: '', heading: 'What we do', intro: '', columns: '2', shape: 'wide', labels: 'band', align: 'right', items: [{ imageUrl: '', imageAlt: '', title: 'First thing', text: '', url: '' }, { imageUrl: '', imageAlt: '', title: 'Second thing', text: '', url: '' }] }
    },
    {
        type: 'services',
        group: 'What you offer',
        name: 'Services',
        desc: 'A grid of things you offer',
        fields: [eyebrow, heading, intro, columns, { key: 'style', label: 'Style', kind: 'select', help: 'Tint cards are numbered, each in one of your tints (Theme › Colours), with a link at the bottom. On phones they scroll sideways.', options: opts(['plain', 'Plain cards'], ['tints', 'Tint cards, numbered, with a link']) }],
        items: { label: 'Service', max: 12, fields: [{ key: 'title', label: 'Name', kind: 'text', max: 100 }, { key: 'text', label: 'Description', kind: 'rich', max: 600 }, image('icon', 'Icon or picture (optional)'), { ...tintField, help: 'For tint cards.' }, { key: 'linkLabel', label: 'Link text', kind: 'text', max: 40, help: 'For tint cards, like “Ask about this →”.' }, { key: 'url', label: 'Link goes to', kind: 'url', max: 500, help: 'For tint cards. The whole card links here.' }] },
        defaults: {
            eyebrow: '', heading: 'What we do', intro: '', columns: '3',
            items: [
                { title: 'First service', text: 'A sentence about it.', icon: '' },
                { title: 'Second service', text: 'A sentence about it.', icon: '' },
                { title: 'Third service', text: 'A sentence about it.', icon: '' }
            ]
        }
    },
    {
        type: 'steps',
        group: 'What you offer',
        name: 'Steps',
        desc: 'How you work, as numbered steps',
        fields: [eyebrow, heading, intro, { key: 'style', label: 'Style', kind: 'select', help: 'Ruled: a dark line across the top, small tinted number tags and thin lines between the steps.', options: opts(['plain', 'Big numbers'], ['ruled', 'Ruled, with number tags']) }],
        items: { label: 'Step', max: 8, fields: [{ key: 'title', label: 'Step', kind: 'text', max: 100 }, { key: 'text', label: 'What happens', kind: 'rich', max: 600 }, { ...tintField, label: 'Number tag colour', help: 'For the ruled style.' }] },
        defaults: { eyebrow: 'How it works', heading: 'From first chat to launch', intro: '', items: [{ title: 'Chat', text: 'We talk about what you need.' }, { title: 'Build', text: 'I design and build it, showing you as I go.' }, { title: 'Launch', text: 'It goes live, and I’m here if you need a hand.' }] }
    },
    {
        type: 'stats',
        group: 'Reviews and people',
        name: 'Numbers',
        desc: 'A row of big numbers, like 40+ sites built',
        fields: [eyebrow, heading, { key: 'align', label: 'Line up', kind: 'select', options: opts(['left', 'On the left'], ['centre', 'Centred']) }, { key: 'size', label: 'Number size', kind: 'select', options: opts(['large', 'Large'], ['small', 'Smaller']) }, { key: 'style', label: 'Style', kind: 'select', help: 'Band suits a dark section (Section › Background › Dark): numbers in your tints, words beside them.', options: opts(['plain', 'Number above the words'], ['band', 'Band: number beside the words']) }, { key: 'box', label: 'Card', kind: 'select', help: 'Put the numbers in your theme’s card style: all in one card with lines between them, or a card each.', options: opts(['none', 'No card'], ['panel', 'One card, lines between'], ['cards', 'A card each'], ['tinted', 'A tinted card each']) }],
        items: { label: 'Number', max: 6, fields: [{ key: 'value', label: 'Number', kind: 'text', help: 'e.g. 40+, 7 years, 100%', max: 20 }, { key: 'label', label: 'What it is', kind: 'text', max: 80 }] },
        defaults: { eyebrow: '', heading: '', items: [{ value: '40+', label: 'Websites built' }, { value: '7', label: 'Years doing this' }, { value: '100%', label: 'Happy clients' }] }
    },
    {
        type: 'logos',
        group: 'Reviews and people',
        name: 'Logos and tools',
        desc: 'A strip of logos, or names as tags',
        fields: [eyebrow, heading, { key: 'style', label: 'Show as', kind: 'select', options: opts(['tags', 'Name tags'], ['logos', 'Logos'], ['scroll', 'Logos scrolling past'], ['tinted', 'Tinted tags in the labels font']) },
            // Left first so logos added before this setting stay where they were; new ones start centred
            { key: 'align', label: 'Line up', kind: 'select', options: opts(['left', 'On the left'], ['centre', 'In the middle'], ['right', 'On the right']), showIf: { key: 'style', is: ['tags', 'logos', 'tinted'] } }],
        items: { label: 'Logo or name', max: 30, fields: [{ key: 'name', label: 'Name', kind: 'text', max: 60 }, image('logo', 'Logo (optional)'), { key: 'url', label: 'Links to (optional)', kind: 'url', max: 500 }, { ...tintField, help: 'For tinted tags.' }] },
        defaults: { eyebrow: '', heading: 'What I use', style: 'tags', align: 'centre', items: [{ name: 'Nuxt', logo: '', url: '' }, { name: 'Vue', logo: '', url: '' }, { name: 'GitHub', logo: '', url: '' }] }
    },
    {
        type: 'timeline',
        group: 'Reviews and people',
        name: 'Timeline',
        desc: 'Experience or history, year by year',
        fields: [eyebrow, heading],
        items: { label: 'Entry', max: 20, fields: [{ key: 'when', label: 'When', kind: 'text', help: 'e.g. 2021 – now', max: 40 }, { key: 'title', label: 'Title', kind: 'text', max: 100 }, { key: 'text', label: 'Details', kind: 'rich', max: 750 }] },
        defaults: { eyebrow: '', heading: 'Experience', items: [{ when: '2021 – now', title: 'Freelance web developer', text: 'Building sites for small businesses.' }] }
    },

    {
        type: 'reviews',
        group: 'Reviews and people',
        name: 'Reviews',
        desc: 'Quotes from customers',
        fields: [eyebrow, heading, { key: 'layout', label: 'Layout', kind: 'select', options: opts(['grid', 'Cards'], ['feature', 'One big quote at a time'], ['stack', 'Stacked list'], ['slider', 'One at a time, centred, with arrows'], ['cards', 'Tinted cards (one review shows big)']), help: 'Tinted cards take your tints (Theme › Colours) and tilt a little when Theme › Tilted stickers is on.' },
            { key: 'note', label: 'Words beside the review', kind: 'rich', max: 600, help: 'Optional, for tinted cards with one review.', showIf: { key: 'layout', is: ['cards'] } },
            { ...buttonLabel, help: 'Optional, under the words beside the review.', showIf: { key: 'layout', is: ['cards'] } },
            { ...buttonUrl, showIf: { key: 'layout', is: ['cards'] } }],
        items: { label: 'Review', max: 12, fields: [{ key: 'quote', label: 'What they said', kind: 'textarea', max: 1200 }, { key: 'name', label: 'Who said it', kind: 'text', max: 100 }, { key: 'role', label: 'Their role or company', kind: 'text', max: 100 }, image('photo', 'Photo (optional)'), { ...tintField, help: 'For tinted cards.' }] },
        defaults: { eyebrow: '', heading: 'What customers say', layout: 'grid', note: '', buttonLabel: '', buttonUrl: '', items: [{ quote: 'Paste a review from a happy customer here.', name: 'Their name', role: 'Where they’re from', photo: '' }] }
    },
    {
        type: 'reviewWall',
        group: 'Reviews and people',
        name: 'Review wall',
        desc: 'Every review at once as a wall of cards, with buttons to filter them by group',
        fields: [eyebrow, heading, intro,
            { key: 'columns', label: 'Columns', kind: 'select', options: opts(['3', '3'], ['2', '2']) },
            { key: 'cards', label: 'Cards', kind: 'select', options: opts(['soft', 'Soft colour'], ['tints', 'Your tints, in turn']), help: 'Tints are set in Theme › Colours. Cards tilt a little when Theme › Stickers and quote cards is playful.' },
            { key: 'filters', label: 'Filter buttons', kind: 'select', options: opts(['show', 'Show, one for each group'], ['hide', 'Hide']), help: 'Give each review a group, like Clients or Colleagues. The buttons show once there are two groups.' },
            { key: 'note', label: 'Words under the wall', kind: 'text', help: 'Optional, like “Worked with us? Add your review.”', max: 300 },
            buttonLabel, buttonUrl],
        items: { label: 'Review', max: 40, fields: [
            { key: 'quote', label: 'What they said', kind: 'textarea', help: 'With Theme › Highlighter on, put ==two equals signs== around words to highlight them.', max: 1200 },
            { key: 'name', label: 'Who said it', kind: 'text', max: 100 },
            { key: 'role', label: 'Their role or company', kind: 'text', max: 100 },
            image('photo', 'Photo (optional)'),
            { key: 'group', label: 'Group', kind: 'text', help: 'Optional, like Clients or Colleagues. Each group gets a filter button.', max: 40 },
            { key: 'linkLabel', label: 'Link text', kind: 'text', help: 'Optional, like “See the project”.', max: 60 },
            { key: 'linkUrl', label: 'Link goes to', kind: 'url', max: 500 },
            { ...tintField, help: 'When Cards is Your tints.' }] },
        defaults: { eyebrow: '', heading: 'What people say', intro: '', columns: '3', cards: 'soft', filters: 'show', note: '', buttonLabel: '', buttonUrl: '', items: [
            { quote: 'Paste a review from a happy customer here.', name: 'Their name', role: 'Where they’re from', photo: '', group: '', linkLabel: '', linkUrl: '', tint: '' },
            { quote: 'And another. Short ones and long ones both look good.', name: 'Their name', role: 'Where they’re from', photo: '', group: '', linkLabel: '', linkUrl: '', tint: '' },
            { quote: 'A third, so the wall has something to stand on.', name: 'Their name', role: 'Where they’re from', photo: '', group: '', linkLabel: '', linkUrl: '', tint: '' }] }
    },
    {
        type: 'reviewSpotlight',
        group: 'Reviews and people',
        name: 'Review spotlight',
        desc: 'One review at a time, big, with arrows, a few details and the full review to open',
        fields: [eyebrow, heading,
            { key: 'counter', label: 'Counter', kind: 'select', options: opts(['show', 'Show, like 01 / 03'], ['hide', 'Hide']) },
            { key: 'cards', label: 'Card colour', kind: 'select', options: opts(['soft', 'Soft colour'], ['tints', 'Your tints, in turn']), help: 'Tints are set in Theme › Colours.' }],
        items: { label: 'Review', max: 20, fields: [
            { key: 'quote', label: 'The best line', kind: 'textarea', help: 'Shown big. With Theme › Highlighter on, put ==two equals signs== around words to highlight them.', max: 400 },
            { key: 'full', label: 'The whole review', kind: 'textarea', help: 'Optional. Opens with a “Read the whole thing” button.', max: 4000 },
            { key: 'name', label: 'Who said it', kind: 'text', max: 100 },
            { key: 'role', label: 'Their role or company', kind: 'text', max: 100 },
            image('photo', 'Photo (optional)'),
            { key: 'details', label: 'Details', kind: 'textarea', help: 'Optional, one per line as Label: value, like “Project: New website”.', max: 300 },
            { key: 'linkLabel', label: 'Link text', kind: 'text', help: 'Optional, like “See the project”.', max: 60 },
            { key: 'linkUrl', label: 'Link goes to', kind: 'url', max: 500 },
            { ...tintField, help: 'When Card colour is Your tints.' }] },
        defaults: { eyebrow: '', heading: '', counter: 'show', cards: 'soft', items: [
            { quote: 'The line from the review that says the most.', full: '', name: 'Their name', role: 'Where they’re from', photo: '', details: 'Project: New website', linkLabel: '', linkUrl: '', tint: '' },
            { quote: 'A second review, so the arrows have somewhere to go.', full: '', name: 'Their name', role: 'Where they’re from', photo: '', details: '', linkLabel: '', linkUrl: '', tint: '' }] }
    },
    {
        type: 'trust',
        group: 'Reviews and people',
        name: 'Trusted by',
        desc: 'Badges for Checkatrade, Trustpilot, Gas Safe and other schemes you belong to, each linking to your profile',
        fields: [eyebrow, heading, intro,
            { key: 'style', label: 'Show as', kind: 'select', options: opts(['cards', 'Cards with a note'], ['badges', 'Badges in a row'], ['strip', 'A slim strip']) },
            { key: 'align', label: 'Line up', kind: 'select', options: opts(['left', 'On the left'], ['centre', 'In the middle']) }],
        items: { label: 'Badge', max: 12, fields: [
            { key: 'service', label: 'Where', kind: 'select', options: opts(...TRUST_SERVICES.map(t => [t.key, t.name] as [string, string])) },
            { key: 'name', label: 'Name of the scheme', kind: 'text', max: 60, help: 'Only for Another scheme.' },
            { key: 'url', label: 'Your profile link', kind: 'url', max: 500, help: 'The page that shows your reviews or membership, so people can check it themselves.' },
            { key: 'note', label: 'Note (optional)', kind: 'text', max: 80, help: 'Like “Members since 2019” or “Registration number 123456”. Don’t type a score here: it goes out of date, and your profile shows the real one.' }
        ] },
        defaults: { eyebrow: '', heading: 'Checked and trusted', intro: '', style: 'cards', align: 'left', items: [{ service: 'checkatrade', name: '', url: '', note: '' }, { service: 'trustpilot', name: '', url: '', note: '' }] }
    },
    {
        type: 'team',
        group: 'Reviews and people',
        name: 'Team',
        desc: 'Photos and roles of the people behind the business',
        fields: [eyebrow, heading, intro],
        items: { label: 'Person', max: 24, fields: [image('photo', 'Photo'), { key: 'name', label: 'Name', kind: 'text', max: 80 }, { key: 'role', label: 'Role', kind: 'text', max: 80 }, { key: 'bio', label: 'Short bio', kind: 'rich', max: 600 }] },
        defaults: { eyebrow: '', heading: 'Meet the team', intro: '', items: [{ photo: '', name: 'Name', role: 'Role', bio: '' }] }
    },
    {
        type: 'faq',
        group: 'Text and media',
        name: 'Questions and answers',
        desc: 'Expandable list of questions',
        fields: [eyebrow, heading, intro, { key: 'style', label: 'Style', kind: 'select', options: opts(['lines', 'Lines between questions'], ['rows', 'Rounded rows with a +']) },
            { key: 'open', label: 'Open answers', kind: 'select', options: opts(['one', 'One at a time: opening one closes the others'], ['many', 'Any number at once']) },
            { key: 'search', label: 'Search box', kind: 'select', options: opts(['no', 'No'], ['yes', 'Yes, above the questions']), help: 'Handy for a long list.' },
            { key: 'topics', label: 'Topic buttons', kind: 'select', options: opts(['no', 'No'], ['yes', 'Yes, from each question’s topic']), help: 'Buttons to show one topic at a time. Give each question a topic below.' }],
        items: { label: 'Question', max: 40, fields: [{ key: 'question', label: 'Question', kind: 'text', max: 200 }, { key: 'answer', label: 'Answer', kind: 'rich', full: true, max: 3000 }, { key: 'topic', label: 'Topic (optional)', kind: 'text', max: 40, help: 'Like “Membership”. Separate more than one with commas. Used by the topic buttons.' }] },
        defaults: { eyebrow: '', heading: 'Questions people ask', intro: '', style: 'lines', open: 'one', search: 'no', topics: 'no', items: [{ question: 'How long does it take?', answer: 'Answer the question here.' }] }
    },

    {
        type: 'tabs',
        group: 'What you offer',
        name: 'Tabs',
        desc: 'Options people switch between, like ride groups or classes: a picture, key facts and words for each',
        fields: [eyebrow, heading, intro,
            { key: 'tabStyle', label: 'Tabs look like', kind: 'select', options: opts(['pills', 'Pills in a bar'], ['lines', 'Words with a line under the chosen one']) },
            { key: 'imageSide', label: 'Picture on the', kind: 'select', options: opts(['left', 'Left'], ['right', 'Right']) },
            { key: 'longText', label: 'Long words', kind: 'select', options: opts(['full', 'Show them all'], ['more', 'Show the start, with Read more for the rest']), help: 'Read more opens the whole text in a pop-up, so long tabs stay tidy and the same height.' }],
        items: { label: 'Tab', max: 10, fields: [
            { key: 'label', label: 'Tab name', kind: 'text', max: 40 },
            { key: 'title', label: 'Heading', kind: 'text', help: 'Optional. The tab name is used if empty.', max: 100 },
            { key: 'badge', label: 'Label', kind: 'text', help: 'Optional. A small coloured label, like “Casual” or “Beginners”.', max: 30 },
            { key: 'facts', label: 'Key facts', kind: 'textarea', help: 'Optional. One per line, as number | what it is, like “11-14 | mph”.', max: 300 },
            { key: 'text', label: 'Text', kind: 'rich', full: true, max: 3000 },
            buttonLabel, buttonUrl,
            image(), alt()
        ] },
        defaults: { eyebrow: '', heading: '', intro: '', tabStyle: 'pills', imageSide: 'left', items: [
            { label: 'First', title: '', badge: '', facts: '', text: 'What this one is about.', buttonLabel: '', buttonUrl: '', imageUrl: '', imageAlt: '' },
            { label: 'Second', title: '', badge: '', facts: '', text: 'What this one is about.', buttonLabel: '', buttonUrl: '', imageUrl: '', imageAlt: '' }
        ] }
    },
    {
        type: 'downloads',
        group: 'Text and media',
        name: 'Documents',
        desc: 'Files to open or download, like rules, forms or price lists',
        fields: [eyebrow, heading, intro,
            { key: 'style', label: 'Show as', kind: 'select', options: opts(['tiles', 'Tiles with an icon'], ['list', 'A list']) }],
        items: { label: 'Document', max: 24, fields: [
            { key: 'title', label: 'Name', kind: 'text', max: 100 },
            { key: 'url', label: 'File', kind: 'url', help: 'Upload a PDF in Media and paste its address, or link to a file elsewhere.', max: 1000 },
            { key: 'note', label: 'Small line under it', kind: 'text', help: 'Optional, like “PDF, 2 pages”.', max: 80 }
        ] },
        defaults: { eyebrow: '', heading: 'Documents', intro: '', style: 'tiles', items: [{ title: 'Price list', url: '', note: '' }] }
    },
    {
        type: 'video',
        group: 'Text and media',
        name: 'Video',
        desc: 'A YouTube or Vimeo video',
        fields: [eyebrow, heading, { key: 'url', label: 'Video address', kind: 'url', help: 'Paste the YouTube or Vimeo link.', max: 500 }, { key: 'caption', label: 'Caption', kind: 'text', max: 200 }],
        defaults: { eyebrow: '', heading: '', url: '', caption: '' }
    },
    {
        type: 'image',
        group: 'Text and media',
        name: 'Big image',
        desc: 'One picture, wide or full width',
        fields: [image('url', 'Image'), alt('alt'), { key: 'width', label: 'Width', kind: 'select', options: opts(['wide', 'Same as the text'], ['full', 'Edge to edge']) }, { key: 'caption', label: 'Caption', kind: 'text', max: 200 }],
        defaults: { url: '', alt: '', width: 'wide', caption: '' }
    },

    {
        type: 'form',
        group: 'Get in touch',
        name: 'Form',
        desc: 'Any form from your Forms inbox',
        fields: [
            eyebrow, heading, intro, { key: 'formId', label: 'Form', kind: 'form', help: 'Replies go to your Forms inbox.' },
            { key: 'layout', label: 'Layout', kind: 'select', options: opts(['one', 'One column'], ['two', 'Two columns: short answers left, message and files right']) },
            { key: 'labels', label: 'Question labels', kind: 'select', options: opts(['normal', 'Normal'], ['small', 'Small capitals']) },
            { key: 'box', label: 'Show the form', kind: 'select', options: opts(['none', 'On the page'], ['card', 'On a white card with a soft shadow']) },
            // Chat: the questions one at a time as message bubbles
            { key: 'display', label: 'Show as', kind: 'select', help: 'A chat asks one question at a time. Visitors can switch to the normal form. Forms with a photos, files or date question always show as a normal form.', options: opts(['form', 'A normal form'], ['chat', 'A chat, one question at a time']) },
            { key: 'chatName', label: 'Name at the top of the chat', kind: 'text', max: 60, help: 'e.g. Dan Horne', showIf: { key: 'display', is: ['chat'] } },
            { key: 'chatStatus', label: 'Words under the name', kind: 'text', max: 80, help: 'e.g. Usually replies the same day', showIf: { key: 'display', is: ['chat'] } },
            { ...image('chatAvatar', 'Photo beside the name (optional)'), showIf: { key: 'display', is: ['chat'] } },
            // Cards beside the form
            { key: 'side', label: 'Beside the form', kind: 'select', options: opts(['none', 'Nothing'], ['cards', 'Cards: other ways to get in touch, what happens next and a note']) },
            { key: 'sideHeading', label: 'First card heading', kind: 'text', max: 60, help: 'e.g. Rather message?', showIf: { key: 'side', is: ['cards'] } },
            { key: 'sideText', label: 'First card text', kind: 'text', max: 200, showIf: { key: 'side', is: ['cards'] } },
            { ...buttonLabel, key: 'sideButtonLabel', label: 'First card button text', showIf: { key: 'side', is: ['cards'] } },
            { ...buttonUrl, key: 'sideButtonUrl', label: 'First card button goes to', help: 'A page, a full web address, or a WhatsApp link like https://wa.me/447700900000.', showIf: { key: 'side', is: ['cards'] } },
            { ...button2Label, key: 'sideButton2Label', label: 'First card second button text', showIf: { key: 'side', is: ['cards'] } },
            { ...button2Url, key: 'sideButton2Url', label: 'First card second button goes to', showIf: { key: 'side', is: ['cards'] } },
            { key: 'nextStepsHeading', label: 'Second card heading', kind: 'text', max: 60, help: 'e.g. What happens next', showIf: { key: 'side', is: ['cards'] } },
            { key: 'nextSteps', label: 'Steps, one per line', kind: 'textarea', max: 1000, help: 'Start each with a short title and a full stop, like “A chat. You tell me what you need.” They’re numbered for you.', showIf: { key: 'side', is: ['cards'] } },
            { key: 'sideNote', label: 'Note at the bottom', kind: 'text', max: 80, help: 'Shown with a dot in your main colour, e.g. Replies usually the same day. Leave empty to leave it out.', showIf: { key: 'side', is: ['cards'] } }
        ],
        defaults: { eyebrow: '', heading: 'Get in touch', intro: '', formId: '', layout: 'one', labels: 'normal', box: 'none', display: 'form', chatName: '', chatStatus: '', chatAvatar: '', side: 'none', sideHeading: '', sideText: '', sideButtonLabel: '', sideButtonUrl: '', sideButton2Label: '', sideButton2Url: '', nextStepsHeading: '', nextSteps: '', sideNote: '' }
    },
    {
        type: 'contact',
        group: 'Get in touch',
        name: 'Contact details',
        desc: 'Address, phone, email and opening hours, with a map',
        fields: [
            eyebrow, heading,
            { key: 'email', label: 'Email', kind: 'text', help: 'Leave these empty to use Settings › Business details.', max: 120 }, { key: 'phone', label: 'Phone', kind: 'text', max: 40 },
            { key: 'address', label: 'Address', kind: 'textarea', max: 300 }, { key: 'hours', label: 'Opening hours', kind: 'textarea', help: 'One line per day or range. Empty: the hours from Settings.', max: 400 },
            { key: 'map', label: 'Map', kind: 'select', options: opts(['show', 'Show a map of the address'], ['hide', 'No map']) }
        ],
        defaults: { eyebrow: '', heading: 'Find us', email: '', phone: '', address: '', hours: '', map: 'show' }
    },
    {
        type: 'hoursMap',
        group: 'Get in touch',
        name: 'Opening hours and map',
        desc: 'Your opening hours as a table, beside a map of your address. Both come from Settings',
        fields: [
            eyebrow, heading,
            { key: 'map', label: 'Map', kind: 'select', options: opts(['embed', 'A map of your address'], ['none', 'No map']), help: 'The map is Google Maps, which may set its own cookies.' }
        ],
        defaults: { eyebrow: '', heading: 'Opening hours', map: 'embed' }
    },
    {
        type: 'map',
        group: 'Get in touch',
        name: 'Map',
        desc: 'Google Maps showing where to find you',
        fields: [
            eyebrow, heading,
            { key: 'address', label: 'Address or place', kind: 'textarea', help: 'Leave empty to use the address in Settings › Business details. Or type it as you would into Google Maps: a business name and town works too.', max: 300 },
            { key: 'zoom', label: 'Zoom', kind: 'select', options: opts(['street', 'Streets around it'], ['area', 'The local area'], ['town', 'The whole town']) },
            { key: 'height', label: 'Height', kind: 'select', options: opts(['medium', 'Medium'], ['short', 'Short'], ['tall', 'Tall']) }
        ],
        defaults: { eyebrow: '', heading: 'Find us', address: '', zoom: 'street', height: 'medium' }
    },
    {
        type: 'socials',
        group: 'Get in touch',
        name: 'Social links',
        desc: 'Your social media, with each network’s icon',
        fields: [
            eyebrow, heading, intro,
            { key: 'style', label: 'Style', kind: 'select', options: opts(['cards', 'Cards with your account names'], ['buttons', 'Buttons'], ['icons', 'Big round icons']), help: 'Uses the links in Settings › Social links.' },
            { key: 'colours', label: 'Colours', kind: 'select', options: opts(['brand', 'Each network’s own colours'], ['site', 'Your main colour']) },
            { key: 'align', label: 'Align', kind: 'select', options: opts(['centre', 'Centre'], ['left', 'Left']) }
        ],
        defaults: { eyebrow: 'Social', heading: 'Follow us', intro: 'See our latest work and news.', style: 'cards', colours: 'brand', align: 'centre' }
    },
    {
        type: 'booking',
        group: 'Get in touch',
        name: 'Booking',
        desc: 'Your Calendly, Timely, Fresha or Treatwell booking',
        fields: [eyebrow, heading, intro,
            { key: 'calendar', label: 'Calendar', kind: 'select', options: opts(['auto', 'The one you’ve connected'], ...BOOKING_TOOLS.map(t => [t.key, t.name] as [string, string])), help: 'Connect one in Integrations › Bookings first.' },
            { key: 'button', label: 'Button text', kind: 'text', help: 'For Fresha, or a Treatwell salon page: they open as a button. Leave empty for “Book now”.', max: 40 },
            { key: 'layout', label: 'Layout', kind: 'select', options: opts(['stacked', 'Heading above the calendar'], ['side', 'Words on the left, calendar on the right'], ['sideFlip', 'Calendar on the left, words on the right']), help: 'Side by side needs a wide screen; phones always stack.' },
            { key: 'width', label: 'Width', kind: 'select', options: opts(['full', 'Full content width'], ['medium', 'Medium'], ['narrow', 'Narrow']) },
            { key: 'align', label: 'Align', kind: 'select', options: opts(['left', 'Left'], ['centre', 'Centre']), showWhen: v => v('layout') === 'stacked' },
            { key: 'height', label: 'Calendar height', kind: 'select', options: opts(['standard', 'Standard'], ['short', 'Short'], ['tall', 'Tall']), help: 'For calendars shown in the page (Calendly, Timely and Treatwell widgets).' },
            { key: 'frame', label: 'Frame', kind: 'select', options: opts(['plain', 'Plain'], ['card', 'In a card'], ['outline', 'Outlined']) }],
        defaults: { eyebrow: '', heading: 'Book a time', intro: 'Pick a time that suits you.', calendar: 'auto', layout: 'stacked', width: 'full', align: 'left', height: 'standard', frame: 'plain' }
    },

    {
        type: 'latestPosts',
        group: 'Work and posts',
        name: 'Latest posts',
        desc: 'Newest posts from your blog',
        fields: [eyebrow, heading, { key: 'count', label: 'How many posts', kind: 'text', help: 'A number from 1 to 12.', max: 2 }],
        defaults: { eyebrow: '', heading: 'From the blog', count: '3' }
    }
]

/** The order blocks are listed in within each library section */
const LIBRARY_ORDER = [
    // Headers
    'hero', 'showcase', 'marquee',
    // Text and media
    'text', 'imageText', 'quote', 'details', 'faq', 'downloads', 'image', 'video', 'carousel',
    // What you offer
    'services', 'tabs', 'steps', 'featureGrid', 'featureRows', 'pictureLinks', 'foodMenu', 'appCards', 'appSpotlight',
    // Work and posts
    'projects', 'portfolio', 'gallery', 'beforeAfter', 'latestPosts',
    // Events
    'eventHeader', 'eventList', 'eventCards', 'eventFeatured', 'eventCalendar', 'eventTimetable',
    // Reviews and people
    'reviews', 'reviewWall', 'reviewSpotlight', 'trust', 'team', 'stats', 'logos', 'timeline',
    // Get in touch
    'cta', 'showcaseCta', 'buttonRow', 'form', 'contact', 'hoursMap', 'map', 'socials', 'booking'
]
BLOCK_TYPES.sort((a, b) => LIBRARY_ORDER.indexOf(a.type) - LIBRARY_ORDER.indexOf(b.type))

export function findBlockType(type: string): BlockType | undefined {
    return BLOCK_TYPES.find(b => b.type === type)
}

export function newBlock(type: string): Block {
    const def = findBlockType(type)!
    return { id: crypto.randomUUID(), type, props: structuredClone(def.defaults) }
}

/** Only web, mail, phone and on-site links. Anything else (javascript:, data:…) becomes empty. */
export function safeUrl(value: string): string {
    const v = value.trim()
    if (!v) return ''
    if (v.startsWith('/') && !v.startsWith('//')) return v
    if (v.startsWith('#')) return v
    if (/^(https?:\/\/|mailto:|tel:)/i.test(v)) return v
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(v)) return `https://${v}`
    return ''
}

function cleanField(field: BlockField, raw: unknown): string {
    const value = typeof raw === 'string' ? raw : ''
    if (field.kind === 'form' || field.kind === 'foodMenu') return /^[0-9a-f-]{36}$/i.test(value) ? value : ''
    if (field.kind === 'mediaCategory') return cleanMediaCategory(value)
    if (field.kind === 'select') return field.options!.some(o => o.value === value) ? value : field.options![0]!.value
    const cut = value.slice(0, field.max ?? 1000)
    if (field.key === 'sectionAnchor') return cut.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
    return field.kind === 'url' || field.kind === 'image' ? safeUrl(cut) : cut
}

/** Rebuilds blocks from the catalogue, dropping unknown types and fields. Used on every save. */
export function cleanBlocks(input: unknown): Block[] {
    if (!Array.isArray(input)) return []
    const out: Block[] = []
    for (const raw of input.slice(0, 100)) {
        if (!raw || typeof raw !== 'object') continue
        const { id, type, props } = raw as { id?: unknown, type?: unknown, props?: Record<string, unknown> }
        const def = typeof type === 'string' ? findBlockType(type) : undefined
        if (!def) continue
        const clean: Record<string, unknown> = {}
        for (const f of [...def.fields, ...SECTION_FIELDS]) clean[f.key] = cleanField(f, props?.[f.key])
        if (def.items) {
            const items = Array.isArray(props?.items) ? props.items.slice(0, def.items.max) : []
            clean.items = items.map((item: Record<string, unknown>) => {
                const row: Record<string, string> = {}
                for (const f of def.items!.fields) row[f.key] = cleanField(f, item?.[f.key])
                return row
            })
        }
        out.push({ id: typeof id === 'string' && /^[\w-]{1,64}$/.test(id) ? id : crypto.randomUUID(), type: def.type, props: clean })
    }
    return out
}

/** Whether the editor shows this setting, given the block's other settings (showIf and showWhen) */
export function fieldShown(type: string, field: BlockField, props: Record<string, unknown>): boolean {
    const v = (key: string) => choice(type, key, props[key])
    if (field.showIf && !field.showIf.is.includes(v(field.showIf.key))) return false
    return !field.showWhen || field.showWhen(v)
}

/** A select field's value with its default when missing (for components and old saved blocks). */
export function choice(type: string, key: string, value: unknown): string {
    const field = findBlockType(type)?.fields.find(f => f.key === key)
    if (!field?.options) return String(value ?? '')
    return field.options.some(o => o.value === value) ? String(value) : field.options[0]!.value
}
