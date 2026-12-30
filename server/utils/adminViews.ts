// A platform admin's saved list view (filters, search, sort, page size), kept per person so it follows
// them from computer to phone. Stored in platform_settings as admin_view:{name}:{userId}.
import { eq } from 'drizzle-orm'

const NAMES = ['clients'] as const
export type AdminViewName = typeof NAMES[number]
export const isAdminViewName = (v: unknown): v is AdminViewName => typeof v === 'string' && (NAMES as readonly string[]).includes(v)

const keyFor = (name: AdminViewName, userId: string) => `admin_view:${name}:${userId}`

/** Only flat string and number values, a few of them, kept short: it's a list view, not a document */
export function cleanAdminView(input: unknown): Record<string, string | number> {
    const out: Record<string, string | number> = {}
    if (!input || typeof input !== 'object' || Array.isArray(input)) return out
    for (const [k, v] of Object.entries(input as Record<string, unknown>).slice(0, 20)) {
        if (!/^[a-zA-Z]{1,20}$/.test(k)) continue
        if (typeof v === 'string') out[k] = v.slice(0, 120)
        else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v
    }
    return out
}

export async function loadAdminView(name: AdminViewName, userId: string) {
    const [row] = await useDb().select({ value: schema.platformSettings.value }).from(schema.platformSettings).where(eq(schema.platformSettings.key, keyFor(name, userId)))
    return cleanAdminView(row?.value)
}

export async function saveAdminView(name: AdminViewName, userId: string, input: unknown) {
    const value = cleanAdminView(input)
    await useDb().insert(schema.platformSettings).values({ key: keyFor(name, userId), value })
        .onConflictDoUpdate({ target: schema.platformSettings.key, set: { value, updatedAt: new Date() } })
    return value
}
