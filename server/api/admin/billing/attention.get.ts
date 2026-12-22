import { and, eq, gt, isNull, lt, sql } from 'drizzle-orm'

/** Admin → Billing, "Needs you": trials ending within 7 days with no plan set yet, and recent cancellations. */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    const db = useDb()
    const soon = new Date(Date.now() + 7 * 86400000)
    const ba = schema.billingAccounts
    const trials = await db.select({
        siteId: schema.sites.id, siteName: schema.sites.name, name: schema.user.name, email: schema.user.email, trialEndsAt: ba.trialEndsAt
    }).from(ba)
        .innerJoin(schema.user, eq(schema.user.id, ba.userId))
        .innerJoin(schema.sites, and(eq(schema.sites.billingUserId, ba.userId), isNull(schema.sites.deletedAt)))
        .where(and(gt(ba.trialEndsAt, new Date()), lt(ba.trialEndsAt, soon), isNull(ba.stripeSubscriptionId), isNull(ba.customPriceId), eq(ba.freePlan, false), eq(schema.user.isPlatformAdmin, false)))
        .orderBy(ba.trialEndsAt)
    return {
        trials: trials.map(t => ({ ...t, trialEndsAt: t.trialEndsAt!.toISOString() })),
        cancellations: await cancellationsFor(sql`${schema.billingCancellations.createdAt} > now() - interval '60 days'`)
    }
})
