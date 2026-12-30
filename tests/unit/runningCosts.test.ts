import { describe, expect, it } from 'vitest'
import { D1_PRICES, quotaLevel, summariseCloudflareUsage, summariseD1Usage, summariseResendUsage } from '../../shared/utils/runningCosts'

describe('Resend quota', () => {
    it('reads Resend’s usage answer', () => {
        const s = summariseResendUsage({ emails: { daily: { used: 85, limit: 100, resets_at: '2026-12-22T23:59:59.999Z' }, monthly: { used: 400, limit: 3000, resets_at: '2027-01-10T10:58:05Z' } } })
        expect(s.daily).toEqual({ used: 85, limit: 100, resetsAt: '2026-12-22T23:59:59.999Z' })
        expect(quotaLevel(s.daily)).toBe('near')
        expect(quotaLevel(s.monthly)).toBe('')
        expect(quotaLevel({ used: 100, limit: 100, resetsAt: '' })).toBe('full')
    })

    it('has no daily cap on a paid plan', () => {
        const s = summariseResendUsage({ emails: { daily: { used: 500, limit: null }, monthly: { used: 900, limit: 50000 } } })
        expect(s.daily.limit).toBeNull()
        expect(quotaLevel(s.daily)).toBe('')
    })
})

describe('Cloudflare usage', () => {
    const mid = new Date(Date.UTC(2026, 11, 16))
    it('is free inside what the plan includes', () => {
        const s = summariseCloudflareUsage({ hostnames: 6, analytics: { requests: 200_000, cpuMs: 1_000_000, storageBytes: 2e9, ops: [{ action: 'GetObject', requests: 5000 }, { action: 'PutObject', requests: 300 }, { action: 'DeleteObject', requests: 50 }] } }, mid)
        expect(s.extra).toBe(0)
        expect(s.classA).toBe(300)
        expect(s.classB).toBe(5000)
        expect(s.storageGb).toBe(2)
    })

    it('charges client domains past 100 even without analytics', () => {
        const s = summariseCloudflareUsage({ hostnames: 130, analytics: null }, mid)
        expect(s.extra).toBeCloseTo(3)
        expect(s.requests).toBeNull()
    })

    it('projects requests to the end of the month', () => {
        const s = summariseCloudflareUsage({ hostnames: 0, analytics: { requests: 10_000_000, cpuMs: 0, storageBytes: 0, ops: [] } }, mid)
        expect(s.extra).toBe(0)
        // 15 of 31 days gone: about 20.7M by the end, 10.7M past the 10M included
        expect(s.projectedExtra).toBeCloseTo(10.67 * 0.30, 1)
    })
})

describe('D1 usage', () => {
    const mid = new Date('2026-12-16T00:00:00Z')
    it('costs nothing within what Workers Paid includes', () => {
        const s = summariseD1Usage({ rowsRead: 1_000_000, rowsWritten: 20_000, sizeBytes: 13_000_000 }, mid)
        expect(s).toMatchObject({ rowsRead: 1_000_000, rowsWritten: 20_000, extra: 0, projectedExtra: 0 })
        expect(s.sizeGb).toBeCloseTo(0.013, 6)
    })
    it('prices rows and storage past the allowance, and projects rows to the month end', () => {
        const s = summariseD1Usage({ rowsRead: 26e9, rowsWritten: 60e6, sizeBytes: 6e9 }, mid)
        // 1 billion rows read over, 10 million written over, 1 GB stored over
        expect(s.extra).toBeCloseTo(1e3 * D1_PRICES.rowsRead.perMillion + 10 * D1_PRICES.rowsWritten.perMillion + D1_PRICES.storageGb.perGb, 6)
        expect(s.projectedExtra).toBeGreaterThan(s.extra)
    })
})
