import { describe, expect, it } from 'vitest'
import { BLOCK_GROUPS, BLOCK_TYPES, choice, cleanBlocks, newBlock, safeUrl, SECTION_FIELDS } from '../../shared/utils/blockTypes'

describe('safeUrl', () => {
    it('keeps web, mail, phone, on-site and anchor links', () => {
        expect(safeUrl('https://example.com/x')).toBe('https://example.com/x')
        expect(safeUrl('/contact')).toBe('/contact')
        expect(safeUrl('#pricing')).toBe('#pricing')
        expect(safeUrl('mailto:a@b.co')).toBe('mailto:a@b.co')
        expect(safeUrl('tel:+441234')).toBe('tel:+441234')
    })
    it('adds https to bare domains', () => {
        expect(safeUrl('example.co.uk')).toBe('https://example.co.uk')
    })
    it('drops dangerous or odd links', () => {
        for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:x', 'data:text/html,hi', '//evil.com', 'vbscript:x', 'not a url']) {
            expect(safeUrl(bad)).toBe('')
        }
    })
})

describe('cleanBlocks', () => {
    it('keeps the hero photo overlay choices: colour, strength and where it sits', () => {
        const [h] = cleanBlocks([{ id: 'h', type: 'hero', props: { layout: 'photo', overlay: 'primary', shade: 'heavy', overlayStyle: 'bottom' } }])
        expect(h!.props).toMatchObject({ overlay: 'primary', shade: 'heavy', overlayStyle: 'bottom' })
        const [n] = cleanBlocks([{ id: 'n', type: 'hero', props: { shade: 'none', overlay: 'pink' } }])
        expect(n!.props).toMatchObject({ shade: 'none', overlay: 'black', overlayStyle: 'even' })
    })
    it('drops unknown block types, unknown fields and non-objects', () => {
        const out = cleanBlocks([{ type: 'nope', props: {} }, 'junk', null, { id: 'a', type: 'text', props: { heading: 'Hi', evil: '<script>' } }])
        expect(out).toHaveLength(1)
        expect(out[0]!.props.heading).toBe('Hi')
        expect(out[0]!.props).not.toHaveProperty('evil')
    })
    it('cleans links and images inside blocks and their items', () => {
        const [hero] = cleanBlocks([{ id: 'h', type: 'hero', props: { buttonUrl: 'javascript:x', imageUrl: 'data:image/png;base64,AA' } }])
        expect(hero!.props.buttonUrl).toBe('')
        expect(hero!.props.imageUrl).toBe('')
        const [g] = cleanBlocks([{ id: 'g', type: 'gallery', props: { items: [{ url: 'javascript:x', alt: 'a' }, { url: '/media/x.png' }] } }])
        expect((g!.props.items as { url: string }[]).map(i => i.url)).toEqual(['', '/media/x.png'])
    })
    it('only allows listed choices, falling back to the first', () => {
        const [h] = cleanBlocks([{ id: 'h', type: 'hero', props: { layout: 'evil', sectionBg: 'purple' } }])
        expect(h!.props.layout).toBe('left')
        expect(h!.props.sectionBg).toBe('')
        expect(choice('hero', 'layout', undefined)).toBe('left')
    })
    it('turns a link name into a safe anchor', () => {
        const [t] = cleanBlocks([{ id: 't', type: 'text', props: { sectionAnchor: 'Our Prices! <b>' } }])
        expect(t!.props.sectionAnchor).toBe('our-prices-b')
    })
    it('caps text length, item counts and the number of blocks', () => {
        const [t] = cleanBlocks([{ id: 't', type: 'text', props: { heading: 'x'.repeat(5000) } }])
        expect((t!.props.heading as string).length).toBe(160)
        const [s] = cleanBlocks([{ id: 's', type: 'stats', props: { items: Array.from({ length: 50 }, () => ({ value: '1' })) } }])
        expect((s!.props.items as unknown[]).length).toBe(6)
        expect(cleanBlocks(Array.from({ length: 150 }, () => ({ type: 'text', props: {} })))).toHaveLength(100)
    })
    it('replaces bad ids and only accepts a form id that looks like one', () => {
        const [f] = cleanBlocks([{ id: '../../x', type: 'form', props: { formId: "1' or 1=1" } }])
        expect(f!.id).toMatch(/^[0-9a-f-]{36}$/)
        expect(f!.props.formId).toBe('')
    })
    it('gives every block type usable starting content that survives cleaning', () => {
        for (const def of BLOCK_TYPES) {
            const b = newBlock(def.type)
            const [clean] = cleanBlocks([b])
            expect(clean, def.type).toBeTruthy()
            for (const f of [...def.fields, ...SECTION_FIELDS]) expect(clean!.props, `${def.type}.${f.key}`).toHaveProperty(f.key)
        }
    })
})

describe('showcase blocks', () => {
    it('start with valid content and keep only known choices', () => {
        for (const type of ['showcase', 'buttonRow', 'carousel', 'featureRows', 'featureGrid', 'showcaseCta', 'appCards', 'appSpotlight']) {
            const block = newBlock(type)
            expect(cleanBlocks([block])[0]!.props).toMatchObject(block.props)
        }
        const [b] = cleanBlocks([{ id: 'a', type: 'showcase', props: { layout: 'sideways', frame: 'tablet', buttonStyle: 'stores', qr: 'yes', imageUrl: 'javascript:alert(1)' } }])
        expect(b!.props).toMatchObject({ layout: 'split', frame: 'photo', buttonStyle: 'stores', qr: 'yes', imageUrl: '' })
    })
    it('lets carousel pictures link somewhere safe', () => {
        const [b] = cleanBlocks([{ id: 'a', type: 'carousel', props: { items: [{ title: 'A', url: 'https://example.com' }, { title: 'B', url: '/work' }, { title: 'C', url: 'javascript:alert(1)' }] } }])
        expect((b!.props.items as { url: string }[]).map(i => i.url)).toEqual(['https://example.com', '/work', ''])
    })
    it('gives the carousel an optional button beside the arrows, linking somewhere safe', () => {
        const [old] = cleanBlocks([{ id: 'a', type: 'carousel', props: { items: [] } }])
        expect(old!.props).toMatchObject({ buttonLabel: '', buttonUrl: '' })
        const [b] = cleanBlocks([{ id: 'b', type: 'carousel', props: { buttonLabel: 'See all our work', buttonUrl: '/work' } }])
        expect(b!.props).toMatchObject({ buttonLabel: 'See all our work', buttonUrl: '/work' })
        const [bad] = cleanBlocks([{ id: 'c', type: 'carousel', props: { buttonLabel: 'X', buttonUrl: 'javascript:alert(1)' } }])
        expect(bad!.props.buttonUrl).toBe('')
    })
    it('keeps each app’s own store links, and drops unsafe ones', () => {
        const [b] = cleanBlocks([{ id: 'a', type: 'appCards', props: { items: [{ title: 'A', appStoreUrl: 'https://apps.apple.com/app/id1', googlePlayUrl: 'javascript:alert(1)', points: 'One\nTwo' }] } }])
        const item = (b!.props.items as Record<string, string>[])[0]!
        expect(item.appStoreUrl).toBe('https://apps.apple.com/app/id1')
        expect(item.googlePlayUrl).toBe('')
        expect(item.points).toBe('One\nTwo')
        const [s] = cleanBlocks([{ id: 'b', type: 'appSpotlight', props: { frame: 'tablet', panel: 'neon', items: [{ icon: 'nope', title: 'X' }] } }])
        expect(s!.props).toMatchObject({ frame: 'phone', panel: 'soft' })
        expect((s!.props.items as { icon: string }[])[0]!.icon).toBe('star')
    })
    it('only keeps icons from the icon set', () => {
        const [b] = cleanBlocks([{ id: 'a', type: 'featureGrid', props: { items: [{ icon: 'bolt', title: 'A' }, { icon: '<svg>', title: 'B' }] } }])
        expect((b!.props.items as { icon: string }[]).map(i => i.icon)).toEqual(['bolt', 'star'])
    })
})

describe('portfolio and menu blocks', () => {
    it('keep a menu choice only when it looks like a menu id (empty = all menus)', () => {
        const id = '0b1f7f6e-6a4c-4c55-9a43-3d3f7d1e2a10'
        const [a, b] = cleanBlocks([{ type: 'foodMenu', props: { menuId: id } }, { type: 'foodMenu', props: { menuId: 'drop table' } }])
        expect(a!.props.menuId).toBe(id)
        expect(b!.props.menuId).toBe('')
    })
    it('tidy the category a Portfolio block shows', () => {
        const [p] = cleanBlocks([{ type: 'portfolio', props: { source: 'category', category: '  Weddings   2025 ' } }])
        expect(p!.props.source).toBe('category')
        expect(p!.props.category).toBe('Weddings 2025')
    })
    it('start Portfolio on favourites and Menu on all menus', () => {
        expect(newBlock('portfolio').props.source).toBe('favourites')
        expect(newBlock('foodMenu').props.menuId).toBe('')
    })
})

describe('review blocks', () => {
    it('start with valid content, keep only known choices and drop unsafe links', () => {
        for (const type of ['reviewWall', 'reviewSpotlight']) {
            const block = newBlock(type)
            expect(cleanBlocks([block])[0]!.props).toMatchObject(block.props)
        }
        const [w] = cleanBlocks([{ id: 'a', type: 'reviewWall', props: { columns: '5', cards: 'neon', filters: 'maybe', items: [{ quote: 'Good', group: 'Clients', linkLabel: 'See it', linkUrl: 'javascript:alert(1)' }] } }])
        expect(w!.props).toMatchObject({ columns: '3', cards: 'soft', filters: 'show' })
        expect((w!.props.items as { linkUrl: string, group: string }[])[0]).toMatchObject({ linkUrl: '', group: 'Clients' })
        const [s] = cleanBlocks([{ id: 'b', type: 'reviewSpotlight', props: { counter: 'big', items: [{ quote: 'Best', full: 'All of it', details: 'Project: Site', linkUrl: '/work/x' }] } }])
        expect(s!.props.counter).toBe('show')
        expect((s!.props.items as Record<string, string>[])[0]).toMatchObject({ full: 'All of it', details: 'Project: Site', linkUrl: '/work/x' })
    })
})

describe('Trusted by block', () => {
    it('keeps badges with a safe profile link and a known scheme', () => {
        const [b] = cleanBlocks([{ id: 't', type: 'trust', props: { style: 'cards', items: [{ service: 'checkatrade', url: 'https://www.checkatrade.com/trades/bramble', note: 'Members since 2019' }, { service: 'gassafe', url: 'javascript:alert(1)' }] } }])
        const items = b!.props.items as Record<string, string>[]
        expect(items[0]).toMatchObject({ service: 'checkatrade', url: 'https://www.checkatrade.com/trades/bramble', note: 'Members since 2019' })
        expect(items[1]!.url ?? '').not.toContain('javascript')
        expect(findTrustService('nonsense').key).toBe('checkatrade')
        expect(findTrustService('other').name).toBe('Another scheme')
    })
})

describe('block library', () => {
    it('puts every block in one of the seven sections, each section in a sensible order', () => {
        expect(BLOCK_GROUPS).toEqual(['Headers', 'Text and media', 'What you offer', 'Work and posts', 'Events', 'Reviews and people', 'Get in touch'])
        for (const b of BLOCK_TYPES) expect(BLOCK_GROUPS, b.type).toContain(b.group)
        for (const g of BLOCK_GROUPS) expect(BLOCK_TYPES.filter(b => b.group === g).length, g).toBeGreaterThan(2)
        const reviews = BLOCK_TYPES.filter(b => b.group === 'Reviews and people').map(b => b.type)
        expect(reviews.slice(0, 3)).toEqual(['reviews', 'reviewWall', 'reviewSpotlight'])
        expect(BLOCK_TYPES.filter(b => b.group === 'Headers')[0]!.type).toBe('hero')
    })
})

describe('Tabs, Documents and the longer FAQ', () => {
    it('keeps each tab’s facts, label and picture, and drops unsafe links', () => {
        const [b] = cleanBlocks([{ id: 't', type: 'tabs', props: { items: [{ label: 'Coffee ride', badge: 'Casual', facts: '11-14 | mph\n35 | miles', text: 'Every other Saturday.', imageUrl: '/media/a/b.jpg', buttonLabel: 'Ask', buttonUrl: 'javascript:alert(1)' }] } }])
        const [t] = b!.props.items as Record<string, string>[]
        expect(t).toMatchObject({ label: 'Coffee ride', badge: 'Casual', facts: '11-14 | mph\n35 | miles', imageUrl: '/media/a/b.jpg' })
        expect(t!.buttonUrl ?? '').not.toContain('javascript')
        expect(choice('tabs', 'tabStyle', undefined)).toBe('pills')
    })

    it('keeps document links and defaults to tiles', () => {
        const [b] = cleanBlocks([{ id: 'd', type: 'downloads', props: { items: [{ title: 'Ride rules', url: '/media/s/r.pdf', note: '' }, { title: 'Bad', url: 'javascript:x' }] } }])
        const items = b!.props.items as Record<string, string>[]
        expect(items[0]).toMatchObject({ title: 'Ride rules', url: '/media/s/r.pdf' })
        expect(items[1]!.url ?? '').not.toContain('javascript')
        expect(choice('downloads', 'style', undefined)).toBe('tiles')
    })

    it('leaves FAQ blocks saved before search and topics as they were', () => {
        expect(choice('faq', 'search', undefined)).toBe('no')
        expect(choice('faq', 'topics', undefined)).toBe('no')
        const [b] = cleanBlocks([{ id: 'f', type: 'faq', props: { search: 'yes', topics: 'yes', items: [{ question: 'Where do you meet?', answer: 'The Mulberry Tree.', topic: 'Rides' }] } }])
        expect((b!.props.items as Record<string, string>[])[0]!.topic).toBe('Rides')
        expect(b!.props.search).toBe('yes')
    })
})
