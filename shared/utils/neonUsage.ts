/**
 * What the Neon database costs: usage from Neon's consumption API (GET /consumption_history/v2/projects, daily)
 * turned into dollars at Neon's list prices. An estimate for Admin; Neon's own Billing page is the real figure.
 */

/** Neon's prices in USD (neon.com/pricing, checked 23 Dec 2026). Launch prices apply to any plan not listed. */
export const NEON_PRICES = {
    launch: { computeHour: 0.106, storageGbMonth: 0.35, restoreGbMonth: 0.2, snapshotGbMonth: 0.09, transferGb: 0.09, branchMonth: 1.5 },
    scale: { computeHour: 0.222, storageGbMonth: 0.35, restoreGbMonth: 0.2, snapshotGbMonth: 0.09, transferGb: 0.09, branchMonth: 1.5 }
} as const
/** Public data transfer each project gets free each month */
export const NEON_FREE_TRANSFER_GB = 500
/** Neon counts a month as 744 hours */
const MONTH_HOURS = 744
const GB = 1e9

export interface NeonConsumptionProject {
    project_id: string
    periods: { period_plan?: string, consumption: { timeframe_start: string, metrics: { metric_name: string, value: number }[] }[] }[]
}

export interface NeonUsageTotals {
    computeHours: number
    /** Root and child branch storage */
    storageGbMonths: number
    /** Instant restore history and snapshots */
    historyGbMonths: number
    transferGb: number
    cost: number
}
export interface NeonUsageSummary {
    plan: string
    total: NeonUsageTotals
    /** The month's likely total, from the share of the month gone */
    projected: number
    days: { date: string, computeHours: number, cost: number }[]
    projects: ({ id: string, name: string } & NeonUsageTotals)[]
}

type Prices = typeof NEON_PRICES[keyof typeof NEON_PRICES]
const pricesFor = (plan: string): Prices => NEON_PRICES[plan as keyof typeof NEON_PRICES] ?? NEON_PRICES.launch

/** One day's (or one project's) metrics as amounts, before the transfer allowance */
function amounts(m: Record<string, number>, p: Prices) {
    const computeHours = (m.compute_unit_seconds ?? 0) / 3600
    const storageGbMonths = ((m.root_branch_bytes_month ?? 0) + (m.child_branch_bytes_month ?? 0)) / GB
    const restore = (m.instant_restore_bytes_month ?? 0) / GB
    const snapshots = (m.snapshot_storage_bytes_month ?? 0) / GB
    const transferGb = (m.public_network_transfer_bytes ?? 0) / GB
    const branches = (m.extra_branches_month ?? 0) / MONTH_HOURS
    const cost = computeHours * p.computeHour + storageGbMonths * p.storageGbMonth + restore * p.restoreGbMonth + snapshots * p.snapshotGbMonth + branches * p.branchMonth
    return { computeHours, storageGbMonths, historyGbMonths: restore + snapshots, transferGb, cost }
}

const empty = (): NeonUsageTotals => ({ computeHours: 0, storageGbMonths: 0, historyGbMonths: 0, transferGb: 0, cost: 0 })
const add = (a: NeonUsageTotals, b: NeonUsageTotals) => {
    for (const k of Object.keys(a) as (keyof NeonUsageTotals)[]) a[k] += b[k]
}

/** Adds up this month's daily usage across projects. `names` maps project ids to names; `now` sets the projection. */
export function summariseNeonUsage(projects: NeonConsumptionProject[], names: Record<string, string>, now: Date): NeonUsageSummary {
    const total = empty()
    const byDay = new Map<string, { computeHours: number, cost: number }>()
    const rows: NeonUsageSummary['projects'] = []
    let plan = ''
    for (const proj of projects) {
        const mine = empty()
        for (const period of proj.periods) {
            plan ||= period.period_plan ?? ''
            const p = pricesFor(period.period_plan ?? '')
            for (const c of period.consumption) {
                const a = amounts(Object.fromEntries(c.metrics.map(x => [x.metric_name, x.value])), p)
                add(mine, a)
                const date = c.timeframe_start.slice(0, 10)
                const d = byDay.get(date) ?? { computeHours: 0, cost: 0 }
                d.computeHours += a.computeHours
                d.cost += a.cost
                byDay.set(date, d)
            }
        }
        // Transfer past the free allowance, charged on the project's month total
        const extraGb = Math.max(0, mine.transferGb - NEON_FREE_TRANSFER_GB)
        mine.cost += extraGb * pricesFor(proj.periods[0]?.period_plan ?? '').transferGb
        add(total, mine)
        rows.push({ id: proj.project_id, name: names[proj.project_id] ?? proj.project_id, ...mine })
    }
    const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
    const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
    const gone = Math.min(1, Math.max(1 / 744, (now.getTime() - start) / (end - start)))
    return {
        plan: plan || 'launch',
        total,
        projected: total.cost / gone,
        days: [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, d]) => ({ date, ...d })),
        projects: rows.sort((a, b) => b.cost - a.cost)
    }
}
