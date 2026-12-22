import { eq, inArray } from 'drizzle-orm'

type Demo = ShowcaseCard & { siteId: string }

// The front page and every page of a demo site ask for this list, so each server instance keeps it for a while
// rather than asking the database every time (Neon is billed by the hour it's awake)
const KEEP_MS = 10 * 60 * 1000
let kept: { at: number, demos: Demo[] } | null = null

/** The live demo sites, in order: deleted and offline sites are left out. */
export async function showcaseDemos(): Promise<Demo[]> {
    if (kept && Date.now() - kept.at < KEEP_MS) return kept.demos
    const db = useDb()
    const [row] = await db.select({ value: schema.platformSettings.value }).from(schema.platformSettings).where(eq(schema.platformSettings.key, 'showcase'))
    const list = cleanShowcase(row?.value)
    const sites = list.length
        ? await db.select({ id: schema.sites.id, name: schema.sites.name, slug: schema.sites.slug, customDomain: schema.sites.customDomain, offline: schema.sites.offline, deletedAt: schema.sites.deletedAt })
            .from(schema.sites).where(inArray(schema.sites.id, list.map(e => e.siteId)))
        : []
    const demos: Demo[] = []
    for (const e of list) {
        const s = sites.find(x => x.id === e.siteId)
        if (!s || s.offline || s.deletedAt) continue
        demos.push({ siteId: s.id, slug: s.slug, name: s.name, kind: e.kind, blurb: e.blurb, image: e.image, url: siteAddress(s), ...(e.wide ? { wide: true } : {}) })
    }
    kept = { at: Date.now(), demos }
    return demos
}

/** This site's place in the showcase, or null when it isn't a demo. */
export async function showcaseFor(siteId: string) {
    return (await showcaseDemos()).find(d => d.siteId === siteId) ?? null
}

/** A demo by its slug (from ?demo= or an application), or null. */
export async function showcaseBySlug(slug: unknown) {
    if (typeof slug !== 'string' || !slug) return null
    return (await showcaseDemos()).find(d => d.slug === slug) ?? null
}

/** Saves the list (platform admins) and forgets this instance's copy. Others pick it up within KEEP_MS. */
export async function saveShowcase(input: unknown) {
    const list = cleanShowcase(input)
    await useDb().insert(schema.platformSettings).values({ key: 'showcase', value: list })
        .onConflictDoUpdate({ target: schema.platformSettings.key, set: { value: list, updatedAt: new Date() } })
    kept = null
    return list
}

/** Where a demo's Make it yours button goes: Slate's front page, with the demo noted. */
export function makeItYoursUrl(slug: string) {
    const host = useRuntimeConfig().public.appHost
    return `${host.startsWith('localhost') ? 'http' : 'https'}://${host}/?demo=${encodeURIComponent(slug)}`
}
