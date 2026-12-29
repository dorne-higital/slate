import { eq } from 'drizzle-orm'

// Where new clients and trials start (Admin › Clients › Defaults), kept in platform_settings.
const KEY = 'defaultIncluded'
let cached: { at: number, value: Included } | null = null

/** The defaults, cached for a minute so every limit check doesn't read the database. */
export async function getDefaultIncluded(): Promise<Included> {
    if (cached && Date.now() - cached.at < 60_000) return cached.value
    const [row] = await useDb().select({ value: schema.platformSettings.value }).from(schema.platformSettings).where(eq(schema.platformSettings.key, KEY))
    const value = cleanIncluded(row?.value ?? null, DEFAULT_INCLUDED)
    cached = { at: Date.now(), value }
    return value
}

export async function setDefaultIncluded(value: Included) {
    await useDb().insert(schema.platformSettings).values({ key: KEY, value })
        .onConflictDoUpdate({ target: schema.platformSettings.key, set: { value, updatedAt: new Date() } })
    cached = { at: Date.now(), value }
}
