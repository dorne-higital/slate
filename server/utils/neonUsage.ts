// The database cost card in Admin: this month's usage from Neon's API, at list prices (shared/utils/neonUsage.ts).
// Asking Neon doesn't wake the database. Kept for 30 minutes per server, well inside Neon's 50 requests a minute.
import { eq } from 'drizzle-orm'

const API = 'https://console.neon.tech/api/v2'
const KEEP_MS = 30 * 60 * 1000
let kept: { at: number, data: NeonUsageSummary } | null = null

async function neon<T>(path: string, key: string): Promise<T> {
    const res = await fetch(`${API}${path}`, { headers: { Accept: 'application/json', Authorization: `Bearer ${key}` } })
    if (!res.ok) {
        const why = res.status === 401 ? 'Neon didn’t accept the API key. Make a new one and set it again with wrangler secret put NUXT_NEON_API_KEY.'
            : res.status === 403 ? 'Neon only shares usage on paid plans. Check the plan in Neon’s console.'
                : res.status === 429 ? 'Neon asked us to slow down. Try again in a minute.'
                    : `Neon answered ${res.status}. Try again later.`
        throw createError({ statusCode: 502, statusMessage: why })
    }
    return res.json() as Promise<T>
}

/** The key's Neon organisation. A personal key lists its organisations; an organisation key can't, but its projects carry the id */
async function orgOf(key: string): Promise<string> {
    const mine = await fetch(`${API}/users/me/organizations`, { headers: { Accept: 'application/json', Authorization: `Bearer ${key}` } })
    if (mine.ok) {
        const id = ((await mine.json()) as { organizations?: { id: string }[] }).organizations?.[0]?.id
        if (id) return id
    }
    const { projects } = await neon<{ projects: { org_id?: string }[] }>('/projects?limit=1', key)
    const id = projects[0]?.org_id
    if (!id) throw createError({ statusCode: 502, statusMessage: 'Neon didn’t say which organisation this key belongs to. Make the key under Organization settings › API keys and set it again.' })
    return id
}

/** This month's usage and estimated cost across every project in the key's Neon organisation, or null with no key */
export async function neonUsage(fresh = false): Promise<NeonUsageSummary | null> {
    const key = useRuntimeConfig().neonApiKey
    if (!key) return null
    if (!fresh && kept && Date.now() - kept.at < KEEP_MS) return kept.data
    const orgId = await orgOf(key)
    const { projects: list } = await neon<{ projects: { id: string, name: string }[] }>(`/projects?org_id=${encodeURIComponent(orgId)}&limit=100`, key)
    const now = new Date()
    const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().replace('.000', '')
    const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString().replace('.000', '')
    const metrics = ['compute_unit_seconds', 'root_branch_bytes_month', 'child_branch_bytes_month', 'instant_restore_bytes_month', 'snapshot_storage_bytes_month', 'public_network_transfer_bytes', 'extra_branches_month'].join(',')
    const projects: NeonConsumptionProject[] = []
    let cursor = ''
    for (let page = 0; page < 5; page++) {
        const q = new URLSearchParams({ from, to, granularity: 'daily', org_id: orgId, metrics, limit: '100' })
        if (cursor) q.set('cursor', cursor)
        const res = await neon<{ projects: NeonConsumptionProject[], pagination?: { cursor?: string } }>(`/consumption_history/v2/projects?${q}`, key)
        projects.push(...res.projects)
        if (!res.pagination?.cursor || res.projects.length < 100) break
        cursor = res.pagination.cursor
    }
    const data = summariseNeonUsage(projects, Object.fromEntries(list.map(p => [p.id, p.name])), now)
    kept = { at: Date.now(), data }
    return data
}

/** The monthly amount (USD) the card warns past, or 0 for none */
export async function dbBudget(): Promise<number> {
    const [row] = await useDb().select({ value: schema.platformSettings.value }).from(schema.platformSettings).where(eq(schema.platformSettings.key, 'db_budget'))
    const n = Number(row?.value)
    return Number.isFinite(n) && n > 0 ? n : 0
}

export async function saveDbBudget(amount: number) {
    await useDb().insert(schema.platformSettings).values({ key: 'db_budget', value: amount })
        .onConflictDoUpdate({ target: schema.platformSettings.key, set: { value: amount, updatedAt: new Date() } })
}
