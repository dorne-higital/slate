import { describe, expect, it } from 'vitest'
import { demoTheme, styleLikeDemo, opensWithPhoto } from '../../shared/utils/demoDesign'
import type { Block } from '../../shared/types'

const block = (type: string, props: Record<string, unknown>, id = type): Block => ({ id, type, props })

describe('demoTheme', () => {
    it('takes the demo’s look but never its logo, favicon or preview strip words', () => {
        const t = demoTheme({ primary: '#123456', headingFont: 'Fraunces', headerStyle: 'centred', footerStyle: 'columns', logo: '/media/demo/logo.png', logoOnDark: '/x.png', footerLogo: '/y.png', favicon: '/f.png', headerStrip: true, headerStripLeft: 'Hi', headerStripRight: 'A preview site for Demo Café' })
        expect(t).toMatchObject({ primary: '#123456', headingFont: 'Fraunces', headerStyle: 'centred', footerStyle: 'columns' })
        for (const k of ['logo', 'logoOnDark', 'footerLogo', 'favicon', 'headerStrip', 'headerStripLeft', 'headerStripRight']) expect(t).not.toHaveProperty(k)
    })
})

describe('styleLikeDemo', () => {
    const demoHome = [
        block('hero', { layout: 'photo', height: 'tall', heading: 'Demo words', imageUrl: 'https://img/demo-hero.jpg', imageAlt: 'Demo café counter', sectionBg: 'dark', sectionSpace: 'roomy', sectionAnchor: 'top' }),
        block('services', { style: 'cards', heading: 'Demo services', sectionBg: 'tint1' })
    ]
    const demoAbout = [block('imageText', { imageSide: 'right', heading: 'Demo about', imageUrl: 'https://img/about.jpg', imageAlt: 'A demo picture' })]

    it('copies layout choices and section options from the same kind of block, keeping their words', () => {
        const mine = [block('hero', { layout: 'left', height: 'normal', heading: 'Bob’s Plumbing', imageUrl: 'https://img/mine.jpg', imageAlt: 'Bob', sectionBg: '', sectionAnchor: '' }, 'h1')]
        const [hero] = styleLikeDemo(mine, [demoHome, demoAbout])
        expect(hero!.props).toMatchObject({ layout: 'photo', height: 'tall', sectionBg: 'dark', sectionSpace: 'roomy', heading: 'Bob’s Plumbing', imageUrl: 'https://img/mine.jpg', imageAlt: 'Bob' })
        expect(hero!.props.sectionAnchor).toBe('')
        expect(hero!.id).toBe('h1')
    })

    it('fills an empty picture from the demo as a placeholder, with its description', () => {
        const [ti] = styleLikeDemo([block('imageText', { imageSide: 'left', heading: 'About Bob', imageUrl: '', imageAlt: '' })], [demoHome, demoAbout])
        expect(ti!.props).toMatchObject({ imageSide: 'right', heading: 'About Bob', imageUrl: 'https://img/about.jpg', imageAlt: 'A demo picture' })
    })

    it('leaves blocks the demo has no match for alone', () => {
        const faq = block('faq', { heading: 'Questions', sectionBg: 'soft' })
        expect(styleLikeDemo([faq], [demoHome])[0]).toEqual(faq)
    })

    it('doesn’t change the blocks it was given', () => {
        const mine = [block('services', { style: 'list', heading: 'Mine' })]
        styleLikeDemo(mine, [demoHome])
        expect(mine[0]!.props.style).toBe('list')
    })
})

describe('opensWithPhoto', () => {
    it('is true only for a photo or banner hero first', () => {
        expect(opensWithPhoto([block('hero', { layout: 'photo' })])).toBe(true)
        expect(opensWithPhoto([block('hero', { layout: 'banner' })])).toBe(true)
        expect(opensWithPhoto([block('hero', { layout: 'left' })])).toBe(false)
        expect(opensWithPhoto([block('cards', {})])).toBe(false)
        expect(opensWithPhoto([])).toBe(false)
    })
})
