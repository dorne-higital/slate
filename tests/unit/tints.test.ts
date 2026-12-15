import { describe, expect, it } from 'vitest'
import { categoryTint, linkLines, lines, moreProjects, tintClass } from '../../shared/utils/tints'
import { THEME_PRESETS, cleanTheme, withPreset } from '../../shared/utils/siteTheme'

describe('tints', () => {
    it('hands tints out in turn unless an item picks one', () => {
        expect([0, 1, 2, 3, 4].map(i => tintClass(i))).toEqual(['blk-tint-1', 'blk-tint-2', 'blk-tint-3', 'blk-tint-4', 'blk-tint-1'])
        expect(tintClass(0, 'tint3')).toBe('blk-tint-3')
        expect(tintClass(2, 'white')).toBe('blk-tint-white')
        expect(tintClass(1, 'nonsense')).toBe('blk-tint-2')
    })

    it('colours categories in the order they first appear', () => {
        const list = [{ category: 'New build' }, { category: 'Redesign' }, { category: 'New build' }, { category: 'Personal' }]
        expect(categoryTint('New build', list)).toBe('blk-tint-1')
        expect(categoryTint('Redesign', list)).toBe('blk-tint-2')
        expect(categoryTint('Personal', list)).toBe('blk-tint-3')
        expect(categoryTint('', list)).toBe('blk-tint-white')
    })

    it('reads one-per-line fields and refuses unsafe links', () => {
        expect(lines(' a \n\n b ')).toEqual(['a', 'b'])
        expect(linkLines('A new website | /contact\nBad | javascript:alert(1)\n| /x')).toEqual([{ label: 'A new website', url: '/contact' }, { label: 'Bad', url: '' }])
    })
})

describe('more like this', () => {
    const list = [
        { path: '/work/a', category: 'Redesign' },
        { path: '/work/b', category: 'New build' },
        { path: '/work/c', category: 'Redesign' },
        { path: '/work/d', category: 'Personal' },
        { path: '/work/e', category: 'Redesign' }
    ]
    it('puts the same category first, never the page itself, three at most', () => {
        expect(moreProjects('/work/a', 'Redesign', list).map(p => p.path)).toEqual(['/work/c', '/work/e', '/work/b'])
        expect(moreProjects('/work/b', 'New build', list).map(p => p.path)).toEqual(['/work/a', '/work/c', '/work/d'])
        expect(moreProjects('/work/a', undefined, list.slice(0, 2)).map(p => p.path)).toEqual(['/work/b'])
    })
})

describe('project page theme options', () => {
    it('keeps valid values and drops the rest', () => {
        const t = cleanTheme({ projectHeader: 'strip', projectMore: true, projectAskLabel: ' Want one like this? ', projectAskUrl: '/contact' })
        expect(t).toMatchObject({ projectHeader: 'strip', projectMore: true, projectAskLabel: 'Want one like this?', projectAskUrl: '/contact' })
        const bad = cleanTheme({ projectHeader: 'huge', projectMore: 'yes', projectAskUrl: 'javascript:alert(1)' })
        expect(bad.projectHeader).toBeUndefined()
        expect(bad.projectMore).toBeUndefined()
        expect(bad.projectAskUrl).toBe('')
    })
})

describe('the Tea Break preset', () => {
    const tea = THEME_PRESETS.find(p => p.name === 'Tea Break')!.theme
    it('survives cleaning unchanged', () => {
        expect(cleanTheme(tea)).toEqual(tea)
    })
    it('leaves nothing behind when another preset is picked', () => {
        const clinic = THEME_PRESETS.find(p => p.name === 'Clinic')!.theme
        const after = withPreset(withPreset({ headerStrip: true }, tea), clinic)
        expect(after).toMatchObject({ ...clinic, tints: [], cardStyle: 'flat', tilt: 'none', labelFont: '', highlight: 'none', headerStrip: true })
    })
})
