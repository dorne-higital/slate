import { describe, expect, it } from 'vitest'
import { NEON_PRICES, summariseNeonUsage } from '../../shared/utils/neonUsage'

const day = (d: string, metrics: Record<string, number>) => ({
    timeframe_start: `${d}T00:00:00Z`,
    timeframe_end: `${d}T23:59:59Z`,
    metrics: Object.entries(metrics).map(([metric_name, value]) => ({ metric_name, value }))
})
const project = (id: string, plan: string, days: ReturnType<typeof day>[]) => ({ project_id: id, periods: [{ period_id: 'p', period_plan: plan, period_start: '2026-12-01T00:00:00Z', consumption: days }] })
const GB = 1e9

describe('summariseNeonUsage', () => {
    const now = new Date('2026-12-11T00:00:00Z') // 10 of December's 31 days gone
    const res = summariseNeonUsage([
        project('slate', 'launch', [
            day('2026-12-01', { compute_unit_seconds: 3600 * 10, root_branch_bytes_month: 2 * GB }),
            day('2026-12-02', { compute_unit_seconds: 3600 * 5, child_branch_bytes_month: 1 * GB, public_network_transfer_bytes: 3 * GB })
        ]),
        project('old', 'launch', [day('2026-12-01', { compute_unit_seconds: 3600 })])
    ], { slate: 'Slate', old: 'Old thing' }, now)

    it('adds compute and storage up at the plan’s prices', () => {
        const p = NEON_PRICES.launch
        expect(res.total.computeHours).toBe(16)
        expect(res.total.storageGbMonths).toBe(3)
        expect(res.total.cost).toBeCloseTo(16 * p.computeHour + 3 * p.storageGbMonth, 6)
        expect(res.plan).toBe('launch')
    })
    it('lists each project by name, biggest cost first', () => {
        expect(res.projects.map(x => x.name)).toEqual(['Slate', 'Old thing'])
        expect(res.projects[1]!.computeHours).toBe(1)
    })
    it('gives a cost for each day, across projects', () => {
        expect(res.days.map(d => d.date)).toEqual(['2026-12-01', '2026-12-02'])
        expect(res.days[0]!.computeHours).toBe(11)
    })
    it('charges data transfer only past the 500 GB each project gets', () => {
        expect(res.total.transferGb).toBe(3)
        const big = summariseNeonUsage([project('x', 'launch', [day('2026-12-01', { public_network_transfer_bytes: 510 * GB })])], {}, now)
        expect(big.total.cost).toBeCloseTo(10 * NEON_PRICES.launch.transferGb, 6)
    })
    it('projects the month from the share of it gone', () => {
        expect(res.projected).toBeCloseTo(res.total.cost * 31 / 10, 6)
    })
    it('uses Scale prices on Scale, and Launch prices for plans it doesn’t know', () => {
        const scale = summariseNeonUsage([project('x', 'scale', [day('2026-12-01', { compute_unit_seconds: 3600 })])], {}, now)
        expect(scale.total.cost).toBeCloseTo(NEON_PRICES.scale.computeHour, 6)
        const odd = summariseNeonUsage([project('x', 'agent', [day('2026-12-01', { compute_unit_seconds: 3600 })])], {}, now)
        expect(odd.total.cost).toBeCloseTo(NEON_PRICES.launch.computeHour, 6)
    })
    it('copes with nothing yet', () => {
        const none = summariseNeonUsage([], {}, now)
        expect(none.total.cost).toBe(0)
        expect(none.days).toEqual([])
    })
})
