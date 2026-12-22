/**
 * Cancel my plan: asks why, then ends it at the end of the period they've paid for (a free plan: 14 days from now).
 * They can keep it until then. Slate's admins get an email with the reason.
 */
export default defineEventHandler(async (event) => {
    const { site, user } = await requirePayer(event)
    const b = await readBody<{ reason?: string, comment?: string, keptBy?: string }>(event)
    const reason = CANCEL_REASONS.find(r => r.key === b.reason)
    if (!reason) throw createError({ statusCode: 400, statusMessage: 'Pick a reason' })
    const comment = String(b.comment ?? '').trim().slice(0, 1000) || null
    const keptBy = String(b.keptBy ?? '').trim().slice(0, 1000) || null
    const db = useDb()
    const { account } = await loadPayer(user.id)
    const summary = await siteBilling(site, user.id)
    if (!account || summary.status !== 'active' || !(account.freePlan || account.stripeSubscriptionId)) {
        throw createError({ statusCode: 400, statusMessage: 'There’s no plan running to cancel.' })
    }
    // Already ending: nothing more to do
    if (account.cancelAtPeriodEnd) return { endsAt: account.currentPeriodEnd?.toISOString() ?? null }

    const after = await endClientPlan(user.id, 'period')
    const endsAt = after.currentPeriodEnd
    await db.insert(schema.billingCancellations).values({ userId: user.id, siteId: site.id, reason: reason.key, comment, keptBy, endsAt })
    const when = endsAt ? endsAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' }) : 'the end of their period'
    await alertPlatformAdmins(`${site.name} cancelled`, `${user.name} (${user.email}) cancelled the plan for ${site.name}. It ends on ${when}.\n\nWhy: ${reason.label}${comment ? `\n\nTheir words: ${comment}` : ''}${keptBy ? `\n\nWhat would have kept them: ${keptBy}` : ''}\n\nThey can keep their plan until then. ${appUrl(`/admin/billing?site=${site.id}`)}`)
        .catch(err => console.error('[billing] cancel alert failed', err))
    return { endsAt: endsAt?.toISOString() ?? null }
})
