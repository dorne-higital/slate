import { and, eq, isNotNull, isNull, ne } from 'drizzle-orm'

/** One client in Admin › Clients: their row, notes, what they use, cancellations and the sites to copy from. */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    const site = await clientSite(getRouterParam(event, 'siteId')!)
    const [row] = await clientRows([site.id])
    const db = useDb()
    const { account } = await loadPayer(site.billingUserId)
    const [forms, people, storageBytes, sites, others] = await Promise.all([
        siteFormCount(site.id),
        sitePeopleCount(site.id),
        storageUsed(site),
        site.billingUserId ? billedSiteCount(site.billingUserId) : Promise.resolve(1),
        db.select({ id: schema.sites.id, name: schema.sites.name }).from(schema.sites)
            .where(and(isNull(schema.sites.deletedAt), isNotNull(schema.sites.billingUserId), ne(schema.sites.id, site.id)))
            .orderBy(schema.sites.name)
    ])
    return {
        ...row!,
        payerId: site.billingUserId,
        notes: account?.adminNotes ?? '',
        usage: { pages: row!.pages.used, forms, people, storageBytes, sites },
        cancellations: site.billingUserId ? await cancellationsFor(eq(schema.billingCancellations.userId, site.billingUserId)) : [],
        otherSites: others
    }
})
