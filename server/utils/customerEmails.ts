import { and, eq } from 'drizzle-orm'
import type { H3Event } from 'h3'

type Site = typeof schema.sites.$inferSelect

const looksLikeEmail = (v: string | undefined) => !!v && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

/** The site's name, logo (as a full address, for email apps), colours and contact details for its emails */
export async function emailBrand(site: Site): Promise<{ brand: EmailBrand, address: string }> {
    const address = await liveAddress(site)
    const base = `${address.includes('localhost') ? 'http' : 'https'}://${address}`
    const theme = { ...DEFAULT_THEME, ...Object.fromEntries(Object.entries(site.theme ?? {}).filter(([, v]) => v)) } as SiteTheme
    const logo = theme.logo ? (theme.logo.startsWith('/') ? `${base}${theme.logo}` : theme.logo) : ''
    const business = cleanBusinessDetails(site.business ?? {})
    return { brand: { name: site.name, logo, theme: { primary: theme.primary, accent: theme.accent, dark: theme.dark }, phone: business.phone ?? '', address: business.address ?? '' }, address: base }
}

/** Sends one of the site's customer emails, if it's switched on. Never throws: an email can't break what triggered it. */
export async function sendCustomerEmail(event: H3Event | undefined, site: Site, key: CustomerEmailKey, to: string, context: Omit<EmailContext, 'site' | 'eventUrl' | 'eventsUrl'> & { eventPath: string }) {
    const settings = cleanSiteEmails(site.emails)
    const email = settings.emails[key]
    if (!email.on || !looksLikeEmail(to)) return false
    const work = (async () => {
        const { brand, address } = await emailBrand(site)
        const c: EmailContext = { ...context, site: site.name, eventUrl: `${address}${context.eventPath}`, eventsUrl: `${address}${EVENTS_PATH}`, accountUrl: `${address}/account` }
        const { subject, html, text } = renderCustomerEmail(email, settings.look, brand, c)
        const replyTo = await siteContact(site)
        return sendEmail({ to, subject, text, fromName: site.name, replyTo: replyTo ?? undefined, rendered: { html, text } })
    })().catch(() => false)
    event?.waitUntil?.(work)
    return work
}

/** Who a reply is from, and the event details, for its customer emails */
export async function eventEmailFor(site: Site, reply: typeof schema.formReplies.$inferSelect) {
    if (!reply.eventPageId || !reply.eventKey) return null
    const db = useDb()
    const [page, form] = await Promise.all([
        db.query.pages.findFirst({ where: and(eq(schema.pages.id, reply.eventPageId), eq(schema.pages.siteId, site.id)), columns: { title: true, path: true } }),
        db.query.forms.findFirst({ where: eq(schema.forms.id, reply.formId), columns: { fields: true } })
    ])
    const fields = (form?.fields ?? []) as { label: string, kind: string }[]
    const emailField = fields.find(f => f.kind === 'email')
    const to = emailField ? String(reply.data[emailField.label] ?? '').trim() : ''
    return {
        to,
        context: {
            name: senderName(fields as Parameters<typeof senderName>[0], reply.data),
            event: page?.title ?? String(reply.data.Event ?? 'the event'),
            date: String(reply.data.Date ?? ''),
            places: reply.eventPlaces ?? 1,
            eventPath: page?.path ?? EVENTS_PATH
        }
    }
}
