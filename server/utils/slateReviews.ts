import { and, eq, isNull } from 'drizzle-orm'

/** The sites someone can name in their review: ones they belong to (any site, for platform admins) */
export async function reviewableSites(user: { id: string, isPlatformAdmin?: boolean | null }) {
    const db = useDb()
    const cols = { id: schema.sites.id, name: schema.sites.name, slug: schema.sites.slug, customDomain: schema.sites.customDomain }
    if (user.isPlatformAdmin) return db.select(cols).from(schema.sites).where(isNull(schema.sites.deletedAt)).orderBy(schema.sites.name)
    return db.select(cols).from(schema.sites)
        .innerJoin(schema.siteMembers, eq(schema.siteMembers.siteId, schema.sites.id))
        .where(and(eq(schema.siteMembers.userId, user.id), isNull(schema.sites.deletedAt)))
        .orderBy(schema.sites.name)
}

/** A site's web address: its own domain, or its Slate address */
export function siteAddress(site: { slug: string, customDomain: string | null }) {
    return `https://${site.customDomain || `${site.slug}.${useRuntimeConfig().public.sitesDomain}`}`
}
