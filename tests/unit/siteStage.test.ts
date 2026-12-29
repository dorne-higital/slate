import { describe, expect, it } from 'vitest'
import { siteStage } from '../../shared/utils/siteStage'

const base = { deleted: false, guides: false, offline: false, billing: 'active' as const, domainLive: false, domainPending: false }

describe('site stage tags', () => {
    it('picks the stage that matters most', () => {
        expect(siteStage({ ...base, deleted: true, offline: true })).toBe('deleted')
        expect(siteStage({ ...base, guides: true, offline: true })).toBe('guides')
        expect(siteStage({ ...base, offline: true, domainLive: true })).toBe('offline')
        expect(siteStage({ ...base, billing: 'expired', domainLive: true })).toBe('paused')
        expect(siteStage({ ...base, domainLive: true })).toBe('live')
        expect(siteStage({ ...base, domainPending: true })).toBe('connecting')
        expect(siteStage({ ...base, demo: true })).toBe('demo')
        expect(siteStage({ ...base, demo: true, offline: true })).toBe('offline')
        expect(siteStage({ ...base, demo: true, deleted: true })).toBe('deleted')
        expect(siteStage(base)).toBe('staging')
        expect(siteStage({ ...base, billing: 'trial' })).toBe('staging')
    })
})
