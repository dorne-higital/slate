export type SiteRole = 'owner' | 'admin' | 'editor' | 'viewer'

export const ROLE_RANK: Record<SiteRole, number> = { viewer: 1, editor: 2, admin: 3, owner: 4 }

export type PageStatus = 'draft' | 'published'

/** One block on a page. `type` maps to a component in app/components/blocks. */
export interface Block {
    id: string
    type: string
    props: Record<string, unknown>
}

/** A client site's look. Every field optional: unset means "use the default" (see shared/utils/siteTheme.ts). */
export interface FooterBadge {
    image: string
    name: string
    url: string
}

export interface SiteTheme {
    /** Buttons, links and highlights */
    primary?: string
    /** Headings and dark sections */
    dark?: string
    /** Light section backgrounds */
    soft?: string
    /** Paragraphs */
    text?: string
    /** Main background */
    background?: string
    /** Small highlights: labels, underlines, icons */
    accent?: string
    headingFont?: string
    bodyFont?: string
    /** Set by the server from the Google Fonts list when saved: the css2 family value and the kind (s, r, d, h, m) */
    headingFontCss?: string
    headingFontKind?: string
    bodyFontCss?: string
    bodyFontKind?: string
    corners?: 'square' | 'soft' | 'round'
    /** Corners on cards and panels: slightly rounded (default) or very rounded. Square corners keep cards square. */
    cardCorners?: 'normal' | 'round'
    /** Bold headings (default), or regular weight for elegant serif fonts */
    headingWeight?: 'bold' | 'regular'
    /** Small labels above headings: bold in the main colour (default), plain in the text colour, or code style ([ 01 ] — Label) */
    labelStyle?: 'colour' | 'plain' | 'mono'
    /** Marks around labels: [ 01 ] — Label, 01 — Label, // 01 — Label or 01 / Label. Auto (default): brackets with code style, none otherwise */
    labelMarks?: 'auto' | 'brackets' | 'none' | 'slashes' | 'slash'
    /** Size of the labels above headings; medium (default) leaves them as they've always been */
    labelSize?: 'xsmall' | 'small' | 'medium' | 'large' | 'xlarge'
    /** Dark swaps the page to the Dark colour with light text */
    scheme?: 'light' | 'dark'
    /** Media library or https image addresses */
    logo?: string
    /** Optional version of the logo for dark or coloured headers and footers (e.g. white lettering) */
    logoOnDark?: string
    /** A different image for the footer only (empty: the light logo on dark footers, else the main logo) */
    footerLogo?: string
    logoHeight?: number
    favicon?: string
    /** Big page headings (hero) and section headings */
    titleSize?: ThemeSize | 'giant'
    headingSize?: ThemeSize
    navSize?: 'small' | 'medium' | 'large'
    headingCase?: TextCase
    navCase?: TextCase
    buttonCase?: TextCase
    /** How buttons move under the pointer: not at all ('darken'), lift or grow. ('none' is kept for old saves: no movement.) */
    buttonHover?: 'darken' | 'lift' | 'grow' | 'none'
    /** Button colours, default and under the pointer. A missing or empty one is worked out from the theme colours. */
    buttons?: ButtonColours
    // ── Layout ──
    headerStyle?: 'standard' | 'centred' | 'mega'
    /** Menu links on their own (default), or gathered in a light rounded pill */
    headerLinks?: 'plain' | 'pill'
    headerColour?: ThemeColourChoice
    headerSticky?: boolean
    /** Frosted glass: the header colour turns see-through and blurs the page behind it */
    headerGlass?: boolean
    /** A thin line along the bottom of the header (on unless switched off) */
    headerLine?: boolean
    headerSocials?: boolean
    /** normal: above the page · overlay: see-through on top of the first section · hidden: no header at all */
    headerMode?: 'normal' | 'overlay' | 'hidden'
    /** Overlay only: light text for dark or coloured top sections, dark text for light ones */
    headerOverlayText?: 'light' | 'dark'
    footerStyle?: 'simple' | 'columns' | 'details' | 'rows'
    /** Badges or logos along the top of the "Centred rows" footer (e.g. memberships, accreditations), each optionally a link */
    footerBadges?: FooterBadge[]
    footerColour?: ThemeColourChoice
    /** Show the business details from Settings (address, phone, email, opening hours) in the footer */
    footerDetails?: boolean
    // ── Added for Tea Break. Every one at its default leaves a site looking exactly as before. ──
    /** Up to four extra (pastel) colours for cards, chips and sections: --site-tint-1..4 */
    tints?: string[]
    /** Words on the main colour: worked out (auto), the Dark colour, or white */
    onPrimary?: 'auto' | 'dark' | 'light'
    /** A third font for small labels (code style labels use it) */
    labelFont?: string
    labelFontCss?: string
    labelFontKind?: string
    /** Headings set tight (display style) or with the normal spacing */
    headingSpacing?: 'normal' | 'tight'
    /** ==words== in headings and text show as a marker swipe (none: they show as typed) */
    highlight?: 'none' | 'marker'
    /** Marker colour; empty = the first tint, else the accent */
    highlightColour?: string
    /** Cards with a dark outline and no shadows, or as before */
    cardStyle?: 'flat' | 'outlined'
    /** A dark outline on every button */
    buttonBorder?: 'none' | 'ink'
    /** Stickers and quote cards tilt a little on bigger screens */
    tilt?: 'none' | 'playful'
    /** Page width: normal (1120px) or wide (1240px, more space at the sides) */
    width?: 'normal' | 'wide'
    /** Space between sections: normal (72px) or more (96px) */
    sectionSpace?: 'normal' | 'roomy'
    /** A thin strip of small text above the header, e.g. "Warrington, UK" and "Replies usually the same day" */
    headerStrip?: boolean
    headerStripLeft?: string
    headerStripRight?: string
    /** A dot in the main colour before the right-hand text */
    headerStripDot?: boolean
    /** The dot's colour: automatic (main colour, or the accent or page colour on a main-colour header), or picked */
    headerStripDotColour?: 'auto' | 'primary' | 'accent' | 'page'
    /** The current page's menu link: underlined (none) or marked with the highlighter */
    headerCurrent?: 'none' | 'marker'
    /** The header button in the main colour (as before) or the dark colour */
    headerButton?: 'main' | 'dark'
    /** Phone menu: plain links, or links as coloured blocks on a dark panel (uses the tints) */
    mobileMenu?: 'plain' | 'tinted'
    /** Size of the links in the phone menu */
    mobileMenuSize?: 'small' | 'medium' | 'large'
    /** Phone menu: sub-pages open as a next level (arrow beside the parent), or show listed under their parent */
    mobileSubmenus?: 'next' | 'open'
    /** Footer on phones: everything showing, or each heading a tap-to-open section */
    footerPhone?: 'open' | 'collapsed'
    /** Footer on phones: the logo centred at the top (added to the three-column footer, which has none), or as on computers */
    footerPhoneLogo?: 'top' | 'same'
    /** Show the Closing section system page above the footer on every page without a form */
    closing?: boolean
    /** Top of project pages: classic (cover beside the details) or strip (chip, big title, a strip of facts, buttons, then a wide cover) */
    projectHeader?: 'classic' | 'strip'
    /** "More like this": three other projects at the bottom of each project page */
    projectMore?: boolean
    /** A button on every project page, like "Want one like this?" (empty = none) */
    projectAskLabel?: string
    projectAskUrl?: string
}

/** main: solid buttons (and the header button) · outline: second buttons · light: buttons on dark or coloured backgrounds */
export type ButtonColourKey =
    | 'mainBg' | 'mainText' | 'mainHoverBg' | 'mainHoverText'
    | 'outlineText' | 'outlineHoverBg' | 'outlineHoverText'
    | 'lightBg' | 'lightText' | 'lightHoverBg' | 'lightHoverText'
export type ButtonColours = Partial<Record<ButtonColourKey, string>>

export type ThemeSize = 'small' | 'medium' | 'large' | 'huge'
export type TextCase = 'none' | 'uppercase' | 'capitalize'
/** A section background picked from the theme's own colours */
export type ThemeColourChoice = 'page' | 'soft' | 'dark' | 'primary' | 'accent' | 'tint1' | 'tint2' | 'tint3' | 'tint4'

export const SOCIAL_NETWORKS = ['facebook', 'instagram', 'x', 'linkedin', 'tiktok', 'youtube', 'pinterest', 'threads'] as const
export type SocialNetwork = typeof SOCIAL_NETWORKS[number]
/** App store links, kept with the social links but never shown as footer icons. Used by the showcase blocks. */
export const APP_STORES = ['appStore', 'googlePlay'] as const
export type AppStore = typeof APP_STORES[number]
export type SiteSocials = Partial<Record<SocialNetwork | AppStore, string>>

/** Site-wide search and sharing defaults. */
export interface SiteSeo {
    /** Added after every page title, e.g. " | Bramble & Oak, Bristol". Empty means the site name. */
    titleSuffix?: string
    /** Used when a page has no description of its own */
    defaultDescription?: string
    /** Used when a page has no share image of its own */
    defaultShareImage?: string
    /** Served as /app-ads.txt: the ad networks allowed to sell ads in the owner's apps (AdMob checks it on the developer's site) */
    appAdsTxt?: string
    /** 'off' when the owner has switched off the privacy policy Slate writes for them (Pages › Privacy policy) */
    privacyPolicy?: 'off'
}

/** Third-party tools connected to a site. Each value is validated against the tool's format. */
export interface SiteIntegrations {
    /** Google Analytics 4 measurement ID, e.g. G-ABC123XYZ */
    ga4?: string
    /** The domain as registered in Plausible, e.g. brambleandoak.co.uk */
    plausible?: string
    /** Meta (Facebook) Pixel ID: digits only */
    metaPixel?: string
    /** Calendly scheduling link, e.g. https://calendly.com/bramble/visit */
    calendly?: string
    /** Timely account name, from bookings.gettimely.com/{name}/book, e.g. forbeautyssake */
    timely?: string
    /** Fresha booking link, e.g. https://www.fresha.com/a/the-beauty-lab-culcheth-po1rm8vw (Fresha can't be shown inside a page, so it's a button) */
    fresha?: string
    /** Treatwell link: a widget.treatwell.co.uk address shows the widget in the page; any other Treatwell page is a button */
    treatwell?: string
    /** Other booking apps (shared/utils/bookingTools.ts): a link to the business's booking page on that app */
    setmore?: string
    simplybook?: string
    acuity?: string
    square?: string
    phorest?: string
    booksy?: string
    cliniko?: string
    resdiary?: string
    opentable?: string
    /** WhatsApp number in international form, digits only, e.g. 447700900123 */
    whatsapp?: string
    /** Google Search Console verification code (the content of its meta tag) */
    googleVerify?: string
    /** Bing Webmaster Tools verification code (msvalidate.01) */
    bingVerify?: string
    /** App Store app ID (digits) for Safari's Smart App Banner */
    iosAppBanner?: string
    /** Apple app ID for universal links: Team ID + bundle ID, e.g. A1B2C3D4E5.com.example.app */
    appleAppLinks?: string
    /** Android app links: package name, a space, then SHA-256 certificate fingerprints separated by spaces */
    androidAppLinks?: string
    /** 'off' when the owner has switched off Slate's built-in visitor stats */
    stats?: string
}

/**
 * Tools that need a secret (webhook addresses, API keys). Server-only: never sent to visitors,
 * and the CMS only ever sees the masked view (SiteConnectionsView).
 */
export interface SiteConnections {
    webhook?: ConnectionBase & { url: string }
    slack?: ConnectionBase & { url: string }
    discord?: ConnectionBase & { url: string }
    mailchimp?: ConnectionBase & { apiKey: string, listId: string, listName: string, formId: string }
    brevo?: ConnectionBase & { apiKey: string, listId: string, listName: string, formId: string }
}
export type ConnectionKey = keyof SiteConnections
export interface ConnectionBase {
    /** Last failed send, so the owner can see something's wrong */
    lastError?: string
    lastErrorAt?: string
    lastOkAt?: string
}
/** What the CMS sees of one connection: enough to recognise it, never the secret. */
export interface ConnectionView {
    hint: string
    listName?: string
    formId?: string
    lastError?: string
    lastErrorAt?: string
    lastOkAt?: string
}
export type SiteConnectionsView = Partial<Record<ConnectionKey, ConnectionView>>

export type MenuSlot = 'header' | 'footer' | 'legal'

export interface MenuItem {
    id: string
    label: string
    /** A page path like /services, or a full web address, mailto: or tel: link */
    url: string
    /** 1 = shown in a dropdown under the item above it (header only) */
    depth: 0 | 1
    button?: boolean
    newTab?: boolean
    /** Header, top-level links only: a card on the right of the dropdown when the header style is Mega */
    feature?: MenuFeature
}

/** A picture and a highlighted link in a megamenu dropdown (a new page, an offer, the latest work) */
export interface MenuFeature {
    /** Media library or https image address */
    image: string
    imageAlt: string
    title: string
    text: string
    /** Button words, like "See bathrooms" */
    label: string
    url: string
}

export interface SiteSummary {
    id: string
    name: string
    slug: string
    customDomain: string | null
    /** Optional CMS sections this site keeps out of its sidebar (SectionKey) */
    hiddenSections: string[]
    /** Customer accounts are on for the site (it can only be turned on when Slate's switch is on) */
    customers: boolean
    role: SiteRole
}

export interface PageListItem {
    id: string
    parentId: string | null
    title: string
    path: string
    status: PageStatus
    hasUnpublishedChanges: boolean
    updatedAt: string
    updatedByName: string | null
    /** Projects (/work/…) and system pages (404…) are only included when asked for (?projects=1, the Pages screen) */
    kind?: 'page' | 'project' | 'system' | 'event'
}

export interface Me {
    id: string
    name: string
    email: string
    emailVerified: boolean
    isPlatformAdmin: boolean
    sites: SiteSummary[]
}

/** A project as shown on cards (Projects block, project pages) */
export interface ProjectCard {
    title: string
    path: string
    category: string
    summary: string
    cover: string
    coverAlt: string
    year: string
    featured: boolean
}

/** Extra details a page has when it's an event (pages.kind = 'event'): shared/utils/events.ts */
export interface EventMeta {
    /** One-off: the dates listed. Repeating: weekly on the chosen days and times */
    schedule: 'once' | 'repeat'
    dates: { date: string, start: string, end: string }[]
    /** days: Monday = 0 … Sunday = 6. until empty = keeps going */
    repeat: { days: number[], times: { start: string, end: string }[], from: string, until: string, skip: string[] }
    category: string
    summary: string
    cover: string
    coverAlt: string
    /** Where it happens, like "Main play room" */
    place: string
    /** As the owner writes it: "£6", "Free", "£9 a child, adults free" */
    price: string
    /** Who it's for: "Under 5s" */
    who: string
    /** Places on each date (0 = no limit). Enquiries for a date take its places */
    places: number
    featured: boolean
}

/** One date and time an event runs. key = "YYYY-MM-DDTHH:MM" */
export interface EventOccurrence {
    key: string
    date: string
    start: string
    end: string
}

/** One date of a published event, as event blocks show it */
export interface EventCard extends EventOccurrence {
    title: string
    path: string
    category: string
    summary: string
    cover: string
    coverAlt: string
    place: string
    price: string
    who: string
    featured: boolean
    /** Places per date (0 = no limit) */
    places: number
    /** Places left on this date, or null when there's no limit */
    left: number | null
}

/** An event as the Events screen and the editor see it */
export interface EditorEvent {
    id: string
    title: string
    slug: string
    path: string
    status: PageStatus
    hasUnpublishedChanges: boolean
    event: EventMeta
    /** The next date still to come */
    next: EventOccurrence | null
    upcomingCount: number
    /** Dates still to come with no places left */
    fullCount: number
    /** Places taken on each date still to come, by date key */
    taken: Record<string, number>
    updatedAt: string
}

/** An event page's own details, for its header and its enquiry form */
/** Someone who asked for a place on an event, for the People list on the Events screen */
export interface EventPerson {
    replyId: string
    formId: string
    /** The date and time asked for, "YYYY-MM-DDTHH:MM" */
    key: string
    /** The date as it was shown when they asked, e.g. "Tue 12 Jan 2027 · 10:30am–12:00pm" */
    dateLabel: string
    name: string
    email: string
    phone: string
    places: number
    /** held: counts against places until confirmed or given back. confirmed: still counts. released: given back */
    status: 'held' | 'confirmed' | 'released'
    createdAt: string
    /** Customer accounts: their account on the site, when they have one */
    customerId?: string | null
    /** They cancelled it themselves from their account */
    cancelled?: boolean
}

export interface EventPageInfo {
    meta: EventMeta
    /** Dates still to come, with places left */
    upcoming: (EventOccurrence & { left: number | null })[]
}

/** Extra details a page has when it's a project (pages.kind = 'project') */
export interface ProjectMeta {
    category?: string
    summary?: string
    cover?: string
    coverAlt?: string
    year?: string
    featured?: boolean
    /** Shown beside the cover: Built 2025, Platform iPhone… */
    details?: { label: string, value: string }[]
    /** Buttons under the details: Visit live site, App Store… */
    links?: { label: string, url: string }[]
}
