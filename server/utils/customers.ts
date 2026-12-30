// Customer accounts on client sites (shared/utils/customers.ts): sign-in links, sessions and their bookings.
// Customers are nothing to do with Slate's own users. A session only ever counts on the site it was made on.
import { and, desc, eq, gt, isNotNull, sql } from 'drizzle-orm'
import type { H3Event } from 'h3'

type Site = typeof schema.sites.$inferSelect
export type Customer = typeof schema.customers.$inferSelect

export const CUSTOMER_COOKIE = 'slate_customer'
/** Readable by the page: only their initials, so cached pages can show who's signed in without asking the server */
export const CUSTOMER_HI_COOKIE = 'slate_customer_hi'
const SESSION_DAYS = 30
const LINK_MINUTES = 30

const toHex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')
export async function hashToken(token: string) {
    return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))
}
function newToken() {
    const bytes = crypto.getRandomValues(new Uint8Array(32))
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Slate's switch for whoever pays (Admin › Clients) and the site's own (Settings) */
export async function customerAccountsOn(site: Site) {
    if (!cleanCustomerSettings(site.customers).on) return false
    return (await payerLimits(site)).limits.customerAccounts
}

/** The site on this address, when it has customer accounts. Otherwise "not found", as if the pages weren't there */
export async function requireCustomerSite(event: H3Event) {
    setResponseHeader(event, 'cache-control', 'private, no-store')
    const site = await resolveTenant(event)
    if (!site || site.deletedAt || !await customerAccountsOn(site)) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    return site
}

/** /api/public/ skips the CMS's origin check, so customer actions check that the request came from this same site */
export function requireSameOriginHost(event: H3Event) {
    const origin = getRequestHeader(event, 'origin')
    if (!origin) return
    let host = ''
    try {
        host = new URL(origin).host
    } catch {}
    if (host !== getRequestHost(event, { xForwardedHost: true })) throw createError({ statusCode: 403, statusMessage: 'Request blocked' })
}

/** Emails a sign-in link, unless this email or sender has asked for a lot of them lately. Says nothing either way */
export async function sendSignInLink(event: H3Event, site: Site, email: string) {
    const db = useDb()
    const ip = getRequestHeader(event, 'cf-connecting-ip') || getRequestIP(event, { xForwardedFor: true }) || 'unknown'
    const sender = await senderHash(ip)
    const [counts] = await db.select({
        byEmail: sql<number>`count(*) filter (where ${schema.customerSignIns.email} = ${email} and ${schema.customerSignIns.createdAt} > now() - interval '30 minutes')::int`,
        bySender: sql<number>`count(*) filter (where ${schema.customerSignIns.senderHash} = ${sender})::int`
    }).from(schema.customerSignIns).where(and(eq(schema.customerSignIns.siteId, site.id), gt(schema.customerSignIns.createdAt, new Date(Date.now() - 3600 * 1000))))
    if ((counts?.byEmail ?? 0) >= 3 || (counts?.bySender ?? 0) >= 10) return
    const token = newToken()
    await db.insert(schema.customerSignIns).values({ siteId: site.id, email, tokenHash: await hashToken(token), senderHash: sender, expiresAt: new Date(Date.now() + LINK_MINUTES * 60 * 1000) })
    const known = await db.query.customers.findFirst({ where: and(eq(schema.customers.siteId, site.id), eq(schema.customers.email, email)), columns: { name: true } })
    const { address } = await emailBrand(site)
    await sendCustomerEmail(event, site, 'accountSignIn', email, {
        name: known?.name ?? '', event: '', date: '', places: 1, eventPath: '/account',
        signInUrl: `${address}/account/sign-in?t=${encodeURIComponent(token)}`
    })
}

/** Uses up a sign-in link: the customer it's for (made now if they're new), or null when it's expired or been used */
export async function useSignInToken(site: Site, token: string): Promise<Customer | null> {
    if (!token || token.length > 100) return null
    const db = useDb()
    // Works as often as it's opened until it expires: email apps open links to check them before the customer does,
    // so a link that only worked once would often be used up before they clicked it. used_at keeps the first time
    const [link] = await db.update(schema.customerSignIns).set({ usedAt: sql`coalesce(${schema.customerSignIns.usedAt}, now())` })
        .where(and(eq(schema.customerSignIns.siteId, site.id), eq(schema.customerSignIns.tokenHash, await hashToken(token)), gt(schema.customerSignIns.expiresAt, new Date())))
        .returning({ email: schema.customerSignIns.email })
    if (!link) return null
    await db.insert(schema.customers).values({ siteId: site.id, email: link.email, name: await nameFromBookings(site.id, link.email) }).onConflictDoNothing()
    return (await db.query.customers.findFirst({ where: and(eq(schema.customers.siteId, site.id), eq(schema.customers.email, link.email)) })) ?? null
}

/** A new customer's name, from the latest form they sent with this email */
async function nameFromBookings(siteId: string, email: string) {
    const reply = await useDb().query.formReplies.findFirst({ where: and(eq(schema.formReplies.siteId, siteId), eq(schema.formReplies.email, email)), orderBy: desc(schema.formReplies.createdAt), columns: { data: true, formId: true } })
    if (!reply) return ''
    const form = await useDb().query.forms.findFirst({ where: eq(schema.forms.id, reply.formId), columns: { fields: true } })
    return senderName((form?.fields ?? []) as Parameters<typeof senderName>[0], reply.data).slice(0, 120)
}

function cookieOptions(event: H3Event) {
    const host = getRequestHost(event, { xForwardedHost: true })
    return { path: '/', sameSite: 'lax' as const, secure: !/^(localhost|[\w-]+\.localhost)(:\d+)?$/.test(host), maxAge: SESSION_DAYS * 24 * 3600 }
}

/** Signs them in on this site: the session cookie and the initials cookie */
export async function startCustomerSession(event: H3Event, site: Site, customer: Customer) {
    const token = newToken()
    await useDb().insert(schema.customerSessions).values({ customerId: customer.id, siteId: site.id, tokenHash: await hashToken(token), expiresAt: new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000) })
    await useDb().update(schema.customers).set({ lastSeenAt: new Date() }).where(eq(schema.customers.id, customer.id))
    setCookie(event, CUSTOMER_COOKIE, token, { ...cookieOptions(event), httpOnly: true })
    setHiCookie(event, customer)
}

export function setHiCookie(event: H3Event, customer: Pick<Customer, 'name' | 'email'>) {
    setCookie(event, CUSTOMER_HI_COOKIE, customerInitials(customer.name, customer.email) || '?', { ...cookieOptions(event), httpOnly: false })
}

/** The customer signed in on this site, or null. Keeps "last signed in" and the session fresh, at most once a day */
export async function currentCustomer(event: H3Event, site: Site): Promise<Customer | null> {
    const token = getCookie(event, CUSTOMER_COOKIE)
    if (!token || token.length > 100) return null
    const db = useDb()
    const [row] = await db.select({ customer: schema.customers, sessionId: schema.customerSessions.id, expiresAt: schema.customerSessions.expiresAt })
        .from(schema.customerSessions)
        .innerJoin(schema.customers, eq(schema.customers.id, schema.customerSessions.customerId))
        .where(and(eq(schema.customerSessions.tokenHash, await hashToken(token)), eq(schema.customerSessions.siteId, site.id), eq(schema.customers.siteId, site.id), gt(schema.customerSessions.expiresAt, new Date())))
    if (!row) return null
    const day = 24 * 3600 * 1000
    if (!row.customer.lastSeenAt || Date.now() - row.customer.lastSeenAt.getTime() > day) {
        await db.batch([
            db.update(schema.customers).set({ lastSeenAt: new Date() }).where(eq(schema.customers.id, row.customer.id)),
            db.update(schema.customerSessions).set({ expiresAt: new Date(Date.now() + SESSION_DAYS * day) }).where(eq(schema.customerSessions.id, row.sessionId))
        ])
    }
    return row.customer
}

export async function requireCustomer(event: H3Event, site: Site) {
    const customer = await currentCustomer(event, site)
    if (!customer) {
        clearCustomerCookies(event)
        throw createError({ statusCode: 401, statusMessage: 'Sign in to see this.' })
    }
    return customer
}

export function clearCustomerCookies(event: H3Event) {
    deleteCookie(event, CUSTOMER_COOKIE, { ...cookieOptions(event), httpOnly: true })
    deleteCookie(event, CUSTOMER_HI_COOKIE, cookieOptions(event))
}

/** Signs out this browser */
export async function endCustomerSession(event: H3Event) {
    const token = getCookie(event, CUSTOMER_COOKIE)
    if (token && token.length <= 100) await useDb().delete(schema.customerSessions).where(eq(schema.customerSessions.tokenHash, await hashToken(token)))
    clearCustomerCookies(event)
}

export interface CustomerBooking {
    id: string
    eventPageId: string
    event: string
    path: string
    summary: string
    key: string
    date: string
    places: number
    state: BookingState
    upcoming: boolean
    cancelledAt: string | null
    createdAt: string
    /** The site took the event or this date away (deleted, unpublished or the date removed) while the place was still on */
    eventCancelled: boolean
    /** The customer cleared it from their account */
    hidden: boolean
}

/** Every event booking on the site made with this email, soonest first */
export async function customerBookings(siteId: string, email: string): Promise<CustomerBooking[]> {
    const rows = await useDb().select({ reply: schema.formReplies, title: schema.pages.title, path: schema.pages.path, meta: schema.pages.event, status: schema.pages.status, kind: schema.pages.kind })
        .from(schema.formReplies)
        .leftJoin(schema.pages, and(eq(schema.pages.id, schema.formReplies.eventPageId), eq(schema.pages.siteId, siteId)))
        .where(and(eq(schema.formReplies.siteId, siteId), eq(schema.formReplies.email, email), isNotNull(schema.formReplies.eventPageId), isNotNull(schema.formReplies.eventKey)))
    const now = ukNow()
    // The dates each event still has from now on, to spot a booked date the site has taken away
    const dates = new Map<string, Set<string>>()
    const stillOn = (pageId: string, meta: unknown, key: string) => {
        if (!dates.has(pageId)) dates.set(pageId, new Set(eventOccurrences(cleanEventMeta(meta), now).map(o => o.key)))
        return dates.get(pageId)!.has(key)
    }
    return rows.map(({ reply: r, title, path, meta, status, kind }) => {
        const state = bookingState(r)
        const upcoming = r.eventKey! > now
        const live = (state === 'held' || state === 'confirmed') && upcoming
        const eventCancelled = live && (!title || kind !== 'event' || status !== 'published' || !stillOn(r.eventPageId!, meta, r.eventKey!))
        return {
        id: r.id,
        eventPageId: r.eventPageId!,
        event: title ?? String(r.data.Event ?? 'Event'),
        path: title && status === 'published' ? path! : EVENTS_PATH,
        summary: (meta as { summary?: string } | null)?.summary ?? '',
        key: r.eventKey!,
        date: String(r.data.Date ?? ''),
        places: r.eventPlaces ?? 1,
        state,
        upcoming,
        cancelledAt: r.eventCancelledAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
        eventCancelled,
        hidden: !!r.customerHiddenAt
        }
    }).sort((a, b) => a.key.localeCompare(b.key))
}

/** Tells the site a customer cancelled (fixed words, to the address new form replies go to) */
export function notifyCustomerCancelled(event: H3Event, site: Site, b: CustomerBooking, customer: Customer) {
    const work = (async () => {
        const to = await siteContact(site)
        if (!to) return
        const who = customer.name || customer.email
        const placesText = b.places === 1 ? '1 place' : `${b.places} places`
        await sendEmail({
            to,
            subject: `${who} cancelled: ${b.event}, ${b.date}`,
            text: `${who} cancelled ${placesText} at ${b.event} on ${b.date} from their account, so the places have gone back for someone else to book.`,
            fromName: site.name,
            replyTo: customer.email,
            button: { label: 'See their bookings', url: appUrl(`/sites/${site.id}/customers/${customer.id}`) }
        })
    })().catch(() => {})
    event.waitUntil?.(work)
    return work
}

/** CMS › Customers: the site, when Slate's switch is on for whoever pays. The site's own switch can be off: they still see who's signed up */
export async function requireCustomersIncluded(site: Site) {
    if (!(await payerLimits(site)).limits.customerAccounts) throw createError({ statusCode: 404, statusMessage: 'Customer accounts aren’t part of this site’s plan.' })
}

/** One of the site's customers, or "not found" */
export async function requireSiteCustomer(siteId: string, customerId: string) {
    const ok = /^[0-9a-f-]{36}$/i.test(customerId)
    const customer = ok ? await useDb().query.customers.findFirst({ where: and(eq(schema.customers.id, customerId), eq(schema.customers.siteId, siteId)) }) : undefined
    if (!customer) throw createError({ statusCode: 404, statusMessage: 'That customer isn’t here. They may have deleted their account.' })
    return customer
}

/** A customer can clear a booking from their account once it's no longer on: cancelled, given back, gone or past */
export function customerCanRemove(b: Pick<CustomerBooking, 'state' | 'upcoming' | 'eventCancelled'>) {
    return b.eventCancelled || !b.upcoming || b.state === 'cancelled' || b.state === 'released'
}
