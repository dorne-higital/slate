import { and, desc, eq, inArray, sql } from 'drizzle-orm'

/** Every site on Slate, for platform admins only. Anyone else gets a 404, as if the route didn't exist. */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })

    const db = useDb()
    const rows = await db
        .select({
            id: schema.sites.id,
            name: schema.sites.name,
            slug: schema.sites.slug,
            customDomain: schema.sites.customDomain,
            createdAt: schema.sites.createdAt,
            deletedAt: schema.sites.deletedAt,
            offline: schema.sites.offline,
            // Correlated subqueries reference "sites"."id" explicitly: a bare column would bind to the inner table
            pageCount: sql<number>`(select count(*) from pages p where p.site_id = "sites"."id")`,
            ownerName: sql<string | null>`(select u.name from site_members m join "user" u on u.id = m.user_id where m.site_id = "sites"."id" and m.role = 'owner' order by m.created_at limit 1)`,
            ownerEmail: sql<string | null>`(select u.email from site_members m join "user" u on u.id = m.user_id where m.site_id = "sites"."id" and m.role = 'owner' order by m.created_at limit 1)`,
            domainLive: sql<boolean>`exists(select 1 from domains d where d.hostname = "sites"."custom_domain" and d.status = 'active')`.mapWith(Boolean),
            domainPending: sql<boolean>`exists(select 1 from domains d where d.site_id = "sites"."id" and d.status <> 'active')`.mapWith(Boolean),
            billingUserId: schema.sites.billingUserId,
            // You're on it yourself (your own sites), rather than it belonging to a client
            member: sql<boolean>`exists(select 1 from site_members m where m.site_id = "sites"."id" and m.user_id = ${user.id})`.mapWith(Boolean)
        })
        .from(schema.sites)
        .orderBy(desc(schema.sites.createdAt))

    const [{ users } = { users: 0 }] = await db.select({ users: sql<number>`count(*)` }).from(schema.user)
    const { sitesDomain } = useRuntimeConfig().public
    const personal = new Set(await personalSiteIds().catch(() => []))
    // The demo sites on slatecms.co.uk's front page get their own tag
    const demos = new Set((await showcaseDemos().catch(() => [])).map(d => d.siteId))

    // Each site's plan, from whoever pays for it
    const payers = [...new Set(rows.map(r => r.billingUserId).filter(Boolean))] as string[]
    const accounts = await chunked(payers, part => db.select().from(schema.billingAccounts).where(inArray(schema.billingAccounts.userId, part)))
    const admins = new Set((await chunked(payers, part => db.select({ id: schema.user.id }).from(schema.user).where(and(inArray(schema.user.id, part), eq(schema.user.isPlatformAdmin, true))))).map(u => u.id))
    const planFor = (userId: string | null) => {
        if (!userId) return { status: 'comped' as BillingStatus, plan: null }
        const a = accounts.find(x => x.userId === userId)
        const status = accountStatus(a, admins.has(userId))
        const agreed = status === 'comped' ? null : agreedPlanOf(a)
        // The agreed price, in words, where there is one
        const plan = agreed ? (agreed.free ? 'Free' : `${formatPence(agreed.amount)}/${agreed.interval === 'year' ? 'yr' : 'mo'}`) : null
        return { status, plan }
    }

    return {
        totals: { sites: rows.length, users },
        sites: rows.map(({ billingUserId, ...r }) => {
            const billing = planFor(billingUserId)
            const isGuides = r.id === useRuntimeConfig().marketingSiteId
            return {
            ...r,
            mine: r.member || isGuides,
            // Your own business's site, never handed over
            personal: personal.has(r.id),
            billing,
            stage: siteStage({ deleted: !!r.deletedAt, guides: isGuides, demo: demos.has(r.id), offline: r.offline, billing: billing.status, domainLive: r.domainLive, domainPending: r.domainPending }),
            createdAt: r.createdAt.toISOString(),
            deletedAt: r.deletedAt?.toISOString() ?? null,
            address: r.domainLive && r.customDomain ? r.customDomain : `${r.slug}.${sitesDomain}`,
            // Slate's own guides site: its blog powers slatecms.co.uk/guides and it stays offline
            isGuides
        }
        })
    }
})
