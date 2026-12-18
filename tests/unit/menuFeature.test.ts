import { describe, expect, it } from 'vitest'
import { cleanMenuItems, menuFeature } from '../../shared/utils/menus'

const feature = { image: 'https://images.example.com/bath.jpg', imageAlt: 'A new bathroom', title: 'Planning a new bathroom?', text: 'One team from first pipe to last tile.', label: 'See bathrooms', url: '/services/bathrooms' }

describe('dropdown feature card', () => {
    it('keeps a feature on a top-level header link', () => {
        const [item] = cleanMenuItems([{ label: 'Services', url: '/services', depth: 0, feature }], 'header')
        expect(item!.feature).toEqual(feature)
    })

    it('drops it on dropdown links and in the footer', () => {
        const items = cleanMenuItems([{ label: 'Services', url: '/services' }, { label: 'Boilers', url: '/boilers', depth: 1, feature }], 'header')
        expect(items[1]!.feature).toBeUndefined()
        expect(cleanMenuItems([{ label: 'Services', url: '/services', feature }], 'footer')[0]!.feature).toBeUndefined()
    })

    it('needs a heading or a picture, and cleans each part', () => {
        expect(menuFeature({ text: 'Only words' })).toBeUndefined()
        expect(menuFeature({ image: 'javascript:alert(1)', title: '' })).toBeUndefined()
        const f = menuFeature({ image: 'http://plain.example.com/a.jpg', title: 'x'.repeat(200), text: 'y'.repeat(400), label: 'Go', url: 'javascript:alert(1)' })!
        expect(f.image).toBe('')
        expect(f.title).toHaveLength(80)
        expect(f.text).toHaveLength(200)
        expect(f.url).toBe('')
        expect(menuFeature({ image: '/media/abc.jpg' })!.image).toBe('/media/abc.jpg')
    })

    it('leaves old menus exactly as they were', () => {
        const [item] = cleanMenuItems([{ id: 'a', label: 'Home', url: '/', depth: 0 }], 'header')
        expect(item).toEqual({ id: 'a', label: 'Home', url: '/', depth: 0, button: false, newTab: false })
    })
})
