import { sql } from 'drizzle-orm'

/** Platform dashboard numbers. Platform admins only; anyone else gets a 404. */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const now = Date.now()
    const day = 86_400_000
    // Every count in one trip to the database
    const [[c], overdue, trialsEnding, backups, accounts, signupRows, recentUsers, failedOrders, pastDue, errorDomains] = await Promise.all([
        rawRows<Record<string, number>>(sql`
            select
                (select count(*) from support_tickets where status = 'open') as supportOpen,
                (select count(*) from support_tickets where status = 'open' and severity = 'p1') as urgentBugs,
                (select count(distinct fingerprint) from error_logs where created_at > ${now - day}) as errorKinds,
                (select count(*) from sites where deleted_at is null and offline = 0) as sitesLive,
                (select count(*) from sites where deleted_at is null and offline = 1) as sitesOffline,
                (select count(*) from sites where deleted_at is not null) as sitesDeleted,
                (select count(*) from sites where deleted_at is null and created_at > ${now - 7 * day}) as sites7,
                (select count(*) from "user") as users,
                (select count(*) from "user" where created_at > ${now - 7 * day}) as users7,
                (select count(*) from "user" where created_at > ${now - 30 * day}) as users30,
                (select count(*) from domains where status = 'active' and hostname not like 'www.%') as domainsActive,
                (select count(*) from domains where status = 'pending' and hostname not like 'www.%') as domainsPending,
                (select count(*) from domains where status = 'error') as domainsError,
                (select count(*) from domain_orders where status = 'active' and simulated = 0) as ordersActive,
                (select count(*) from domain_orders where status = 'failed') as ordersFailed,
                (select coalesce(sum(price), 0) from domain_orders where status = 'active' and simulated = 0) as orderRevenue,
                (select count(*) from form_replies where created_at > ${now - 7 * day}) as replies7,
                (select count(*) from pages where published_at > ${now - 7 * day}) as published7`),
        rawRows<{ number: string | null, total: number, due_at: number, site: string | null }>(sql`
            select i.number, i.total, i.due_at, s.name as site from custom_invoices i left join sites s on s.id = i.site_id
            where i.status = 'open' and i.due_at < ${now} order by i.due_at limit 5`),
        rawRows<{ name: string, email: string, trial_ends_at: number, site: string | null, site_id: string | null }>(sql`
            select u.name, u.email, b.trial_ends_at,
                (select s.name from sites s where s.billing_user_id = u.id and s.deleted_at is null order by s.created_at limit 1) as site,
                (select s.id from sites s where s.billing_user_id = u.id and s.deleted_at is null order by s.created_at limit 1) as site_id
            from billing_accounts b join "user" u on u.id = b.user_id
            where b.stripe_subscription_id is null and u.is_platform_admin = 0
              and b.trial_ends_at between ${now} and ${now + 3 * day}
            order by b.trial_ends_at limit 5`),
        listBackups().catch(() => [] as BackupInfo[]),
        rawRows<{ user_id: string, interval: string | null, status: string | null, trial_ends_at: number | null, stripe_subscription_id: string | null, cancel_at_period_end: boolean, free_plan: boolean, current_period_end: number | null, custom_amount: number | null, custom_interval: string | null, is_platform_admin: boolean, sites: number }>(sql`
            select b.user_id, b.interval, b.status, b.trial_ends_at, b.stripe_subscription_id, b.cancel_at_period_end, b.free_plan, b.current_period_end, b.custom_amount, b.custom_interval, u.is_platform_admin,
                (select count(*) from sites s where s.billing_user_id = b.user_id and s.deleted_at is null) as sites
            from billing_accounts b join "user" u on u.id = b.user_id`, { bools: ['cancel_at_period_end', 'free_plan', 'is_platform_admin'] }),
        rawRows<{ day: string, n: number }>(sql`
            select strftime('%Y-%m-%d', created_at / 1000, 'unixepoch') as day, count(*) as n from "user"
            where created_at >= ${now - 30 * day} group by 1`),
        rawRows<{ name: string, email: string, created_at: number, site_name: string | null, site_id: string | null }>(sql`
            select u.name, u.email, u.created_at,
                (select s.name from sites s where s.billing_user_id = u.id order by s.created_at limit 1) as site_name,
                (select s.id from sites s where s.billing_user_id = u.id and s.deleted_at is null order by s.created_at limit 1) as site_id
            from "user" u order by u.created_at desc limit 6`),
        rawRows<{ domain_name: string, error: string | null }>(sql`select domain_name, error from domain_orders where status = 'failed' order by created_at desc limit 5`),
        rawRows<{ name: string, email: string }>(sql`select u.name, u.email from billing_accounts b join "user" u on u.id = b.user_id where b.status = 'past_due' limit 5`),
        rawRows<{ hostname: string, status_detail: string | null }>(sql`select hostname, status_detail from domains where status = 'error' limit 5`)
    ])
    const { supportOpen, urgentBugs, errorKinds, sitesLive, sitesOffline, sitesDeleted, sites7, users, users7, users30, domainsActive, domainsPending, domainsError, ordersActive, ordersFailed, orderRevenue, replies7, published7 } = Object.fromEntries(Object.entries(c!).map(([k, v]) => [k, Number(v)])) as Record<string, number>
    const lastBackup = backups[0] ? new Date(backups[0].createdAt) : null
    const backupStale = !lastBackup || now - lastBackup.getTime() > 4 * day
    // The last 30 days, today last, with the days nobody signed up as 0
    const byDay = new Map(signupRows.map(r => [r.day, Number(r.n)]))
    const signupDays = Array.from({ length: 30 }, (_, i) => {
        const d = new Date(now - (29 - i) * day).toISOString().slice(0, 10)
        return { day: d, n: byDay.get(d) ?? 0 }
    })

    // Clients and money coming in, using the same rules as the rest of billing; prices are each client's agreed one
    const plans = { trial: 0, expired: 0, pastDue: 0, cancelling: 0, paying: 0, free: 0 }
    let mrr = 0
    for (const a of accounts) {
        if (a.is_platform_admin || !a.sites) continue
        const status = accountStatus({
            userId: a.user_id, interval: a.interval, status: a.status, trialEndsAt: a.trial_ends_at ? new Date(a.trial_ends_at) : null,
            stripeSubscriptionId: a.stripe_subscription_id, cancelAtPeriodEnd: a.cancel_at_period_end, freePlan: a.free_plan,
            currentPeriodEnd: a.current_period_end ? new Date(a.current_period_end) : null
        } as typeof schema.billingAccounts.$inferSelect, false)
        if (status === 'trial') plans.trial++
        else if (status === 'expired') plans.expired++
        else if (status !== 'comped') {
            if (status === 'past_due') plans.pastDue++
            if (a.cancel_at_period_end) plans.cancelling++
            if (a.free_plan) plans.free++
            else if (a.stripe_subscription_id) {
                plans.paying++
                const amount = a.custom_amount ?? 0
                mrr += (a.custom_interval ?? a.interval) === 'year' ? Math.round(amount / 12) : amount
            }
        }
    }

    return {
        live: stripeIsLive(),
        sites: { live: sitesLive, offline: sitesOffline, deleted: sitesDeleted, new7: sites7 },
        people: { total: users, new7: users7, new30: users30 },
        billing: { ...plans, mrr, domainRevenueYear: orderRevenue },
        domains: { active: domainsActive, pending: domainsPending, error: domainsError, bought: ordersActive, failedOrders: ordersFailed },
        activity: { replies7, published7 },
        support: { open: supportOpen },
        signups: signupDays.map(d => ({ day: d.day, n: Number(d.n) })),
        recentUsers: recentUsers.map(u => ({ name: u.name, email: u.email, createdAt: new Date(u.created_at).toISOString(), siteName: u.site_name, siteId: u.site_id })),
        attention: [
            ...(urgentBugs ? [{ kind: 'p1', text: `${urgentBugs} urgent ${urgentBugs === 1 ? 'problem' : 'problems'} reported (P1)`, detail: 'A customer says their site is down or Slate isn’t working', link: '/admin/support' }] : []),
            ...(supportOpen ? [{ kind: 'support', text: `${supportOpen} support ${supportOpen === 1 ? 'ticket needs' : 'tickets need'} a reply`, detail: 'Open Support to answer', link: '/admin/support' }] : []),
            ...(errorKinds ? [{ kind: 'errors', text: `${errorKinds} kind${errorKinds === 1 ? '' : 's'} of error in the last 24 hours`, detail: 'See what went wrong and clear the ones you’ve fixed', link: '/admin/errors' }] : []),
            ...(backupStale ? [{ kind: 'backup', text: lastBackup ? 'The last backup is more than 4 days old' : 'There are no backups yet', detail: lastBackup ? `Last one ${lastBackup.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}. Check Errors for why, then back up now.` : 'Press Back up now to make the first one', link: '/admin/backups' }] : []),
            ...overdue.map(i => ({ kind: 'invoice', text: `Invoice ${i.number ?? ''} for ${formatPence(i.total)} is overdue`.replace('  ', ' '), detail: `${i.site ?? 'A site'} · was due ${new Date(i.due_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`, link: '/admin/clients' })),
            ...failedOrders.map(o => ({ kind: 'domain-order', text: `Paid domain ${o.domain_name} didn’t finish setting up`, detail: o.error ?? '', link: '/admin/domains' })),
            ...pastDue.map(p => ({ kind: 'past-due', text: `${p.name}’s last payment failed`, detail: p.email })),
            ...trialsEnding.map(t => ({ kind: 'trial', text: `${t.name}’s trial ends ${new Date(t.trial_ends_at).toLocaleDateString('en-GB', { weekday: 'long' })}`, detail: `${t.email}${t.site ? ` · ${t.site}` : ''}. A good time to check in.`, link: t.site_id ? `/sites/${t.site_id}` : undefined })),
            ...errorDomains.map(d => ({ kind: 'domain', text: `${d.hostname} has a problem`, detail: d.status_detail ?? '' }))
        ]
    }
})
