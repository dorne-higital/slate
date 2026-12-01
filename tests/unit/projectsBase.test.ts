import { describe, expect, it } from 'vitest'
import { cleanProjectsBase, projectsBaseOf, projectSlugOf } from '../../shared/utils/projects'

describe('where project pages live', () => {
    it('starts at /work', () => {
        expect(projectsBaseOf(null)).toBe('/work')
        expect(projectsBaseOf('')).toBe('/work')
        expect(projectsBaseOf('case-studies')).toBe('/case-studies')
    })
    it('turns what was typed into one tidy address part', () => {
        expect(cleanProjectsBase(' Case Studies ')).toBe('case-studies')
        expect(cleanProjectsBase('/our-work/')).toBe('our-work')
        expect(cleanProjectsBase('Portfolio!')).toBe('portfolio')
    })
    it('refuses addresses Slate or the blog already use, and empty ones', () => {
        for (const v of ['blog', 'Blog', 'api', 'media', 'get-app', '', '   ', '!!!']) expect(cleanProjectsBase(v), v).toBeNull()
    })
    it('refuses very long addresses', () => {
        expect(cleanProjectsBase('a'.repeat(41))).toBeNull()
        expect(cleanProjectsBase('a'.repeat(40))).toBe('a'.repeat(40))
    })
    it('finds a project’s own part of its address', () => {
        expect(projectSlugOf('/work/oak-kitchen')).toBe('oak-kitchen')
        expect(projectSlugOf('/case-studies/oak-kitchen')).toBe('oak-kitchen')
    })
})
