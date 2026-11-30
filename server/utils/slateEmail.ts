/**
 * Slate's own email: everything sent to @slatecms.co.uk (hello@ and anything else) forwards to Dan's private inbox.
 * The inbox is set in Admin (platform_settings 'slate_mail_to'), falling back to the Worker secret NUXT_SLATE_MAIL_TO.
 * It's never in the code or on a public page.
 * Uses the domain-zones token, which can change email settings (the local key can't).
 */
import { eq } from 'drizzle-orm'

export interface SlateEmailStatus {
    /** Where everything @slatecms.co.uk goes (admins only) */
    to: string
    /** The private inbox is set and the email settings can be changed */
    ready: boolean
    /** slatecms.co.uk has mail records, so mail is accepted */
    receiving: boolean
    /** Everything @slatecms.co.uk is forwarded */
    forwarding: boolean
    /** The private inbox has pressed Cloudflare's confirmation link */
    confirmed: boolean
}

const apex = () => stripPort(useRuntimeConfig().public.appHost)

/** The private inbox: Dan's choice in Admin, else the Worker secret. */
export async function slateMailTo(): Promise<string> {
    const [row] = await useDb().select().from(schema.platformSettings).where(eq(schema.platformSettings.key, 'slate_mail_to'))
    return (typeof row?.value === 'string' && row.value) || useRuntimeConfig().slateMailTo || ''
}

/** Changes the private inbox, and points the forwarding at it straight away when it can. */
export async function changeSlateMailTo(to: string) {
    await useDb().insert(schema.platformSettings).values({ key: 'slate_mail_to', value: to })
        .onConflictDoUpdate({ target: schema.platformSettings.key, set: { value: to, updatedAt: new Date() } })
    if (domainZonesEnabled() && useRuntimeConfig().cloudflareZoneId) await setUpSlateEmail()
}

async function hasMailRecords(domain: string) {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=MX`, { headers: { accept: 'application/dns-json' } }).catch(() => null)
    const data = await res?.json().catch(() => null) as { Answer?: unknown[] } | null
    return !!data?.Answer?.length
}

export async function slateEmailStatus(): Promise<SlateEmailStatus> {
    const config = useRuntimeConfig()
    const to = await slateMailTo()
    const ready = !!to && domainZonesEnabled() && !!config.cloudflareZoneId
    const receiving = await hasMailRecords(apex())
    if (!ready) return { to, ready, receiving, forwarding: false, confirmed: false }
    const all = (await listEmailForwards(config.cloudflareZoneId, apex()).catch(() => [])).find(f => f.from === '*' && f.to.toLowerCase() === to.toLowerCase())
    return { to, ready, receiving, forwarding: !!all, confirmed: !!all?.confirmed }
}

/** Switches on email for slatecms.co.uk and sends everything to the private inbox. Safe to repeat. */
export async function setUpSlateEmail() {
    const to = await slateMailTo()
    if (!to) throw createError({ statusCode: 400, statusMessage: 'Choose the inbox it should go to first.' })
    await addEmailForward(useRuntimeConfig().cloudflareZoneId, apex(), '*', to)
}
