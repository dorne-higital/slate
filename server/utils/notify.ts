import { and, eq, gt, isNotNull, isNull, lt, or } from 'drizzle-orm'
import type { H3Event } from 'h3'

type Site = typeof schema.sites.$inferSelect

/** Who hears about a site's form replies: its reply email, or else whoever pays for it / its first owner. */
export async function siteContact(site: Site) {
    if (site.replyEmail) return site.replyEmail
    const db = useDb()
    const userId = site.billingUserId ?? (await db.query.siteMembers.findFirst({ where: and(eq(schema.siteMembers.siteId, site.id), eq(schema.siteMembers.role, 'owner')) }))?.userId
    if (!userId) return null
    return (await db.query.user.findFirst({ where: eq(schema.user.id, userId), columns: { email: true } }))?.email ?? null
}

/** Photos sent with the notification email, up to this much in all; bigger sets are viewed in Slate */
const ATTACH_LIMIT = 15 * 1024 * 1024

export function notifyFormReply(event: H3Event, site: Site, form: { id: string, name: string, fields: FormField[] }, data: Record<string, string>, page: string | null, replyId: string, files: { key: string, filename: string, size: number }[] = []) {
    // Webhooks, Slack, Discord and email lists, if the site has any and its plan includes them
    if (site.connections && Object.keys(site.connections).length) {
        event.waitUntil?.((async () => {
            if (!connectionsAllowed((await payerLimits(site)).limits)) return
            await sendReplyToConnections({ site, form, data, page, replyId, address: await liveAddress(site), sentAt: new Date() })
        })().catch(() => {}))
    }
    const work = (async () => {
        const to = await siteContact(site)
        if (!to) return
        const emailField = form.fields.find(f => f.kind === 'email')
        const visitorEmail = emailField ? data[emailField.label] : undefined
        // Their photos go with the email, so they can be seen straight away on a phone
        const total = files.reduce((n, f) => n + f.size, 0)
        const attachments = files.length && total <= ATTACH_LIMIT
            ? (await Promise.all(files.map(async (f) => {
                    const raw = await useMediaStorage().getItemRaw<Uint8Array | ArrayBuffer>(f.key).catch(() => null)
                    return raw ? { filename: f.filename, content: Buffer.from(raw instanceof Uint8Array ? raw : new Uint8Array(raw)).toString('base64') } : null
                }))).filter(a => !!a)
            : []
        const missingFiles = files.length > 0 && attachments.length !== files.length
        const fileNote = files.length ? (missingFiles ? ' Their files were too big to attach, so open the reply in Slate to see them.' : ` ${files.length === 1 ? 'Their file is' : 'Their files are'} attached.`) : ''
        // Emails › New form reply: from the person (or "{site} via Slate"), with the owner's subject and message
        const parts = formEmailParts(site.formEmail, site.name, form, data, page)
        const text = `${parts.message}${fileNote}${visitorEmail ? `${parts.message.includes('\n') ? '\n\n' : ' '}Reply to this email to answer them.` : ''}`
        // Owners who only use email can turn the button off, but it stays when their files are only in Slate
        const button = parts.button || missingFiles ? { label: 'Open in Slate', url: appUrl(`/sites/${site.id}/forms?form=${form.id}&reply=${replyId}`) } : undefined
        // Emails › New form reply › Look: in the site's own colours and layout instead of Slate's
        const rendered = parts.look === 'site'
            ? renderSiteEmail({ subject: parts.subject, heading: '', message: text, rows: Object.entries(data), button: button ?? null }, cleanSiteEmails(site.emails).look, (await emailBrand(site)).brand)
            : undefined
        await sendEmail({
            to,
            fromName: parts.fromName,
            replyTo: visitorEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(visitorEmail) ? visitorEmail : undefined,
            subject: parts.subject,
            text,
            rows: Object.entries(data),
            attachments,
            button,
            rendered: rendered ? { html: rendered.html, text: rendered.text } : undefined
        })
    })()
    event.waitUntil?.(work)
}

export async function sendInviteEmail(to: string, siteName: string, inviterName: string, role: SiteRole, url: string) {
    return sendEmail({
        to,
        subject: `${inviterName} invited you to ${siteName} on Slate`,
        text: `${inviterName} has invited you to work on ${siteName} as ${role === 'admin' || role === 'owner' ? 'an' : 'a'} ${ROLE_INFO[role].name.toLowerCase()}: ${ROLE_INFO[role].can.toLowerCase()}.\n\nThe link works once and lasts 14 days.`,
        button: { label: `Join ${siteName}`, url }
    })
}

export async function sendPasswordResetEmail(to: string, name: string, url: string) {
    return sendEmail({
        to,
        subject: 'Reset your Slate password',
        text: `Hi ${name.split(' ')[0]},\n\nSomeone asked to reset the password for your Slate account. If it was you, press the button below. The link lasts an hour.\n\nIf it wasn’t you, ignore this email. Your password stays the same.`,
        button: { label: 'Choose a new password', url }
    })
}

/** "Your site is ready": the link from an approved application to choose a password and sign in. */
export async function sendWelcomeEmail(to: string, name: string, business: string, url: string) {
    return sendEmail({
        to,
        subject: `Your ${business} website is ready`,
        text: `Hi ${name.split(' ')[0]},\n\nYour new website for ${business} is ready for you on Slate. Press the button below to choose a password and sign in. You’ll see your site straight away and can change anything you like.\n\nThe link works once and lasts 7 days. Your 14-day free trial starts today, and we’ll set up your plan with you.\n\nAny questions, just reply to this email.\n\nDan, Slate`,
        button: { label: 'Choose your password', url }
    })
}

/** Tells every platform admin about something that needs a person (e.g. a paid domain that didn't set up). */
export async function alertPlatformAdmins(subject: string, text: string) {
    const admins = await useDb().select({ email: schema.user.email }).from(schema.user).where(eq(schema.user.isPlatformAdmin, true))
    if (admins.length) await sendEmail({ to: admins.map(a => a.email), subject: `[Slate] ${subject}`, text })
}

/** Daily: remind people whose free trial ends in the next 3 days and whose card plan from Slate is waiting for their card (once each). */
export async function sendTrialReminders() {
    const db = useDb()
    const soon = new Date(Date.now() + 3 * 24 * 3600 * 1000)
    const due = await db.select({ userId: schema.billingAccounts.userId, trialEndsAt: schema.billingAccounts.trialEndsAt, email: schema.user.email, name: schema.user.name, isAdmin: schema.user.isPlatformAdmin })
        .from(schema.billingAccounts)
        .innerJoin(schema.user, eq(schema.user.id, schema.billingAccounts.userId))
        .where(and(isNotNull(schema.billingAccounts.trialEndsAt), gt(schema.billingAccounts.trialEndsAt, new Date()), lt(schema.billingAccounts.trialEndsAt, soon), isNull(schema.billingAccounts.stripeSubscriptionId), isNull(schema.billingAccounts.trialReminderSentAt), isNotNull(schema.billingAccounts.customPriceId), eq(schema.billingAccounts.freePlan, false), or(isNull(schema.billingAccounts.collection), eq(schema.billingAccounts.collection, 'card'))))
    let sent = 0
    for (const d of due) {
        if (d.isAdmin) continue
        const site = await db.query.sites.findFirst({ where: and(eq(schema.sites.billingUserId, d.userId), isNull(schema.sites.deletedAt)) })
        if (!site) continue
        const days = Math.max(1, Math.ceil((d.trialEndsAt!.getTime() - Date.now()) / 86400000))
        await sendEmail({
            to: d.email,
            subject: `Set up your Slate payments: ${days} ${days === 1 ? 'day' : 'days'} left`,
            text: `Hi ${d.name.split(' ')[0]},\n\nYour plan for ${site.name} is ready and waiting for your card. Add it before ${d.trialEndsAt!.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/London' })} to keep your site online.\n\nIf you don’t, your site is paused, not deleted, and it comes back as soon as you add your card.`,
            button: { label: 'Set up your payments', url: appUrl(`/sites/${site.id}/billing`) }
        })
        await db.update(schema.billingAccounts).set({ trialReminderSentAt: new Date() }).where(eq(schema.billingAccounts.userId, d.userId))
        sent++
    }
    return sent
}

export async function sendVerifyEmail(to: string, name: string, url: string) {
    return sendEmail({
        to,
        subject: 'Confirm your email for Slate',
        text: `Hi ${name.split(' ')[0]},\n\nPlease confirm this is your email address. It keeps your account safe and lets you invite people to your site. The link lasts 3 days.\n\nIf you didn’t sign up for Slate, ignore this email.`,
        button: { label: 'Confirm my email', url }
    })
}

/** A one-off invoice from Slate, with the Stripe pay page. */
export async function sendInvoiceEmail(to: { name: string, email: string }, siteName: string, inv: typeof schema.customInvoices.$inferSelect) {
    if (!inv.hostedUrl) return false
    const due = inv.dueAt ? ` It’s due by ${inv.dueAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.` : ''
    return sendEmail({
        to: to.email,
        subject: `Invoice ${inv.number ?? ''} for ${siteName}: ${formatPence(inv.total)}`.replace('  ', ' '),
        text: `Hi ${to.name.split(' ')[0]},\n\nHere’s an invoice for ${formatPence(inv.total)} for ${siteName}: ${inv.description}.${due}\n\nYou can pay by card, and download a PDF, from the link below.`,
        button: { label: 'View and pay', url: inv.hostedUrl }
    })
}

/** Tells a client about the plan Slate has set up for them in Admin › Clients: the price, and what it includes. */
export async function sendPlanEmail(to: { name: string, email: string }, site: { id: string, name: string }, outcome: 'waiting' | 'started' | 'free' | 'changed', p: PlanInput, included: Included) {
    const per = p.interval === 'year' ? 'a year' : 'a month'
    const price = `${formatPence(p.amount)} ${per}`
    const includes = `\n\nIt includes:\n${includedRows(included).map(r => `• ${r}`).join('\n')}`
    const day = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' })
    const first = p.firstPaymentAt ? ` Your first payment is on ${day(p.firstPaymentAt)}.` : ''
    const hi = `Hi ${to.name.split(' ')[0]},\n\n`
    const button = { label: outcome === 'waiting' ? 'Set up your payments' : 'See your plan', url: appUrl(`/sites/${site.id}/billing`) }
    const text = {
        waiting: `${hi}Your Slate plan for ${site.name} is ready: ${price}.${first}\n\nPress the button below to add your card. Stripe keeps it safe and takes each payment for you, and you can see your plan, invoices and card in Billing at any time.`,
        started: `${hi}Your Slate plan for ${site.name} is set up: ${price}. We’ll email you an invoice ${p.firstPaymentAt ? `on ${day(p.firstPaymentAt)}` : 'shortly'}, then one ${p.interval === 'year' ? 'each year' : 'each month'}, to pay within ${p.daysUntilDue} days by card or bank transfer.`,
        free: `${hi}Your Slate plan for ${site.name} is set up. There’s nothing to pay through Slate: your price is paid separately, as we agreed.`,
        changed: `${hi}Your Slate plan for ${site.name} has changed to ${price}, ${p.when === 'now' ? 'from today. The difference for the rest of this period is charged now' : 'from your next payment'}.`
    }[outcome]
    return sendEmail({ to: to.email, subject: outcome === 'waiting' ? `Set up your payments for ${site.name}` : `Your Slate plan for ${site.name}`, text: `${text}${includes}\n\nAny questions, just reply to this email.\n\nDan, Slate`, button })
}
