import { and, eq, inArray, isNull, sql } from 'drizzle-orm'

type Site = typeof schema.sites.$inferSelect
type Account = typeof schema.billingAccounts.$inferSelect

export type ClientStatus = 'paying' | 'trial' | 'waiting' | 'cancelling' | 'paused' | 'free' | 'slate'

export interface ClientRow {
    siteId: string
    name: string
    address: string
    client: { name: string, email: string } | null
    agreed: AgreedPlan | null
    status: ClientStatus
    pages: { used: number, limit: number }
    storageBytes: number
    included: Included
    /** Set by Slate for this client (otherwise they're on the defaults) */
    ownIncluded: boolean
}

/** One word for where a client is, for Admin › Clients */
export function clientStatus(status: BillingStatus, account: Account | null | undefined): ClientStatus {
    if (status === 'comped') return 'slate'
    if (status === 'expired') return 'paused'
    const agreed = agreedPlanOf(account)
    if (status === 'trial') return agreed && !agreed.free && agreed.collection === 'card' && !account?.stripeSubscriptionId ? 'waiting' : 'trial'
    if (account?.cancelAtPeriodEnd) return 'cancelling'
    return account?.freePlan ? 'free' : 'paying'
}

/**
 * Every live site with its client, agreement, status, use and what's included. A fixed number of queries
 * whatever the number of sites: grouped counts, never one query per row.
 */
export async function clientRows(siteIds?: string[]): Promise<ClientRow[]> {
    const db = useDb()
    // D1 takes at most 100 values a query, so long lists of ids are looked up in pieces
    const sites = siteIds
        ? (await chunked(siteIds, part => db.select().from(schema.sites).where(and(isNull(schema.sites.deletedAt), inArray(schema.sites.id, part))))).sort((a, b) => a.name.localeCompare(b.name))
        : await db.select().from(schema.sites).where(isNull(schema.sites.deletedAt)).orderBy(schema.sites.name)
    if (!sites.length) return []
    const payers = [...new Set(sites.map(s => s.billingUserId).filter(Boolean))] as string[]
    const ids = sites.map(s => s.id)
    const [accounts, users, pages, storage, defaults] = await Promise.all([
        chunked(payers, part => db.select().from(schema.billingAccounts).where(inArray(schema.billingAccounts.userId, part))),
        chunked(payers, part => db.select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, isPlatformAdmin: schema.user.isPlatformAdmin }).from(schema.user).where(inArray(schema.user.id, part))),
        chunked(ids, part => db.select({ siteId: schema.pages.siteId, n: sql<number>`count(*)` }).from(schema.pages).where(inArray(schema.pages.siteId, part)).groupBy(schema.pages.siteId)),
        chunked(payers, part => db.select({ userId: schema.sites.billingUserId, n: sql<string>`coalesce(sum(${schema.media.size}), 0)` })
            .from(schema.media).innerJoin(schema.sites, eq(schema.sites.id, schema.media.siteId))
            .where(inArray(schema.sites.billingUserId, part)).groupBy(schema.sites.billingUserId)),
        getDefaultIncluded()
    ])
    const { sitesDomain } = useRuntimeConfig().public
    return sites.map((s) => {
        const account = accounts.find(a => a.userId === s.billingUserId) ?? null
        const payer = users.find(u => u.id === s.billingUserId) ?? null
        const status = s.billingUserId ? accountStatus(account, !!payer?.isPlatformAdmin) : 'comped'
        const included = limitsFor(status, account?.included ?? null, defaults)
        return {
            siteId: s.id,
            name: s.name,
            address: s.customDomain ?? `${s.slug}.${sitesDomain}`,
            client: payer && !payer.isPlatformAdmin ? { name: payer.name, email: payer.email } : null,
            agreed: status === 'comped' ? null : agreedPlanOf(account),
            status: clientStatus(status, account),
            pages: { used: pages.find(p => p.siteId === s.id)?.n ?? 0, limit: included.pagesPerSite },
            storageBytes: Number(storage.find(r => r.userId === s.billingUserId)?.n ?? 0),
            included,
            ownIncluded: !!account?.included
        }
    })
}

/** The site and its paying client for the routes that change what a client gets; 404 when Slate covers it. */
export async function clientSite(siteId: string) {
    if (!isUuid(siteId)) throw createError({ statusCode: 404, statusMessage: 'Site not found' })
    const site = await useDb().query.sites.findFirst({ where: and(eq(schema.sites.id, siteId), isNull(schema.sites.deletedAt)) })
    if (!site) throw createError({ statusCode: 404, statusMessage: 'Site not found' })
    return site
}

/** The payer of a site who isn't a platform admin, with their billing record made if it's missing. */
export async function clientPayer(site: Site) {
    if (!site.billingUserId) throw createError({ statusCode: 404, statusMessage: 'Slate covers this site, so there’s no client to set this for. Set their plan first.' })
    const { account, payer } = await loadPayer(site.billingUserId)
    if (!payer || payer.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Slate covers this site, so there’s no client to set this for. Set their plan first.' })
    if (!account) await useDb().insert(schema.billingAccounts).values({ userId: payer.id }).onConflictDoNothing()
    return { payer, account: account ?? null }
}
