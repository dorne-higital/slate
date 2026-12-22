import { describe, expect, it } from 'vitest'
import { cleanBlocks, fieldShown, findBlockType } from '../../shared/utils/blockTypes'

const hero = findBlockType('hero')!
/** The hero's settings that show for these props (missing props take their defaults) */
const shown = (props: Record<string, unknown>) => hero.fields.filter(f => fieldShown('hero', f, props)).map(f => f.key)

describe('hero settings show only when they do something', () => {
    it('words on the left: no picture, overlay or picture settings', () => {
        const s = shown({ layout: 'left' })
        for (const k of ['imageUrl', 'imageAlt', 'imageStyle', 'badgeTitle', 'tag', 'shade', 'overlay', 'overlayStyle', 'inset', 'shape', 'side', 'panel', 'chatName', 'sticker']) expect(s).not.toContain(k)
        for (const k of ['heading', 'text', 'buttonLabel', 'chips', 'height']) expect(s).toContain(k)
    })
    it('words over a photo: the overlay, inset and bottom edge', () => {
        const s = shown({ layout: 'photo' })
        for (const k of ['imageUrl', 'shade', 'overlay', 'overlayStyle', 'inset', 'shape']) expect(s).toContain(k)
        expect(s).not.toContain('imageStyle')
    })
    it('side by side: the badge only on a rounded or round picture, its small print only on rounded', () => {
        expect(shown({ layout: 'split', imageStyle: 'plain' })).not.toContain('badgeTitle')
        expect(shown({ layout: 'split', imageStyle: 'rounded' })).toEqual(expect.arrayContaining(['badgeTitle', 'badgeText', 'tag', 'side']))
        const circle = shown({ layout: 'split', imageStyle: 'circle' })
        expect(circle).toContain('badgeTitle')
        expect(circle).not.toContain('badgeText')
    })
    it('the chat preview keeps its tag, but not the picture', () => {
        const s = shown({ layout: 'chat' })
        expect(s).toEqual(expect.arrayContaining(['chatName', 'chatMessages', 'tag']))
        expect(s).not.toContain('imageUrl')
    })
    it('the new layouts show their own settings', () => {
        expect(shown({ layout: 'half' })).toEqual(expect.arrayContaining(['imageUrl', 'side', 'panel']))
        expect(shown({ layout: 'card' })).toEqual(expect.arrayContaining(['imageUrl', 'panel', 'cardSide', 'inset', 'shape']))
        expect(shown({ layout: 'card' })).not.toContain('side')
        expect(shown({ layout: 'stacked' })).toContain('imageUrl')
        expect(shown({ layout: 'stacked' })).not.toContain('panel')
    })
    it('the tag style shows once there are tags', () => {
        expect(shown({ layout: 'left', chips: '' })).not.toContain('chipStyle')
        expect(shown({ layout: 'left', chips: 'Free parking' })).toContain('chipStyle')
    })
})

describe('new hero options', () => {
    it('keep good values and fall back to defaults for old blocks', () => {
        const [b] = cleanBlocks([{ id: 'a', type: 'hero', props: { layout: 'half', side: 'left', panel: 'dark', cardSide: 'right', chipStyle: 'ticks' } }])
        expect(b!.props).toMatchObject({ layout: 'half', side: 'left', panel: 'dark', cardSide: 'right', chipStyle: 'ticks' })
        const [old] = cleanBlocks([{ id: 'b', type: 'hero', props: { layout: 'split' } }])
        expect(old!.props).toMatchObject({ side: 'right', panel: 'soft', cardSide: 'left', chipStyle: 'tints' })
    })
})
