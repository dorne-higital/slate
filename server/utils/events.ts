import { and, asc, eq, gte, inArray, isNotNull, sql } from 'drizzle-orm'

type PageRow = typeof schema.pages.$inferSelect

/** The event page with this id on this site, or a 404 */
export async function requireEvent(siteId: string, id: string) {
    if (!isUuid(id)) throw createError({ statusCode: 404, statusMessage: 'Event not found' })
    const row = await useDb().query.pages.findFirst({ where: and(eq(schema.pages.id, id), eq(schema.pages.siteId, siteId), eq(schema.pages.kind, 'event')) })
    if (!row) throw createError({ statusCode: 404, statusMessage: 'Event not found' })
    return row
}

/** An event's details with defaults filled in, for pages saved before a field existed */
export const eventMetaOf = (r: Pick<PageRow, 'event'>): EventMeta => cleanEventMeta(r.event ?? {})

/**
 * Places taken on each date still to come, per event page: Map(pageId → Map(dateKey → places)).
 * Enquiries count until they're deleted or their place is given back.
 */
export async function placesTaken(siteId: string, pageIds: string[]): Promise<Map<string, Map<string, number>>> {
    const out = new Map<string, Map<string, number>>()
    if (!pageIds.length) return out
    const rows = await chunked(pageIds, part => useDb()
        .select({ page: schema.formReplies.eventPageId, key: schema.formReplies.eventKey, n: sql<number>`coalesce(sum(${schema.formReplies.eventPlaces}), 0)` })
        .from(schema.formReplies)
        .where(and(
            eq(schema.formReplies.siteId, siteId),
            inArray(schema.formReplies.eventPageId, part),
            isNotNull(schema.formReplies.eventKey),
            gte(schema.formReplies.eventKey, ukNow().slice(0, 10)),
            eq(schema.formReplies.eventReleased, false)
        ))
        .groupBy(schema.formReplies.eventPageId, schema.formReplies.eventKey))
    for (const r of rows) {
        if (!r.page || !r.key) continue
        if (!out.has(r.page)) out.set(r.page, new Map())
        out.get(r.page)!.set(r.key, Number(r.n))
    }
    return out
}

/** Places left on one date: null when the event has no limit */
export const placesLeft = (meta: EventMeta, taken: Map<string, number> | undefined, key: string) =>
    meta.places ? Math.max(0, meta.places - (taken?.get(key) ?? 0)) : null

/** An event page's dates still to come, with places left on each */
export async function eventPageInfo(siteId: string, page: Pick<PageRow, 'id' | 'event'>): Promise<EventPageInfo> {
    const meta = eventMetaOf(page)
    const upcoming = eventOccurrences(meta, ukNow())
    const taken = meta.places && upcoming.length ? (await placesTaken(siteId, [page.id])).get(page.id) : undefined
    return { meta, upcoming: upcoming.map(o => ({ ...o, left: placesLeft(meta, taken, o.key) })) }
}

/** Every date still to come of the site's published events, soonest first, for event blocks */
export async function liveEventCards(siteId: string, limit = 500): Promise<EventCard[]> {
    const rows = await useDb().select({ id: schema.pages.id, title: schema.pages.title, path: schema.pages.path, event: schema.pages.event })
        .from(schema.pages)
        .where(and(eq(schema.pages.siteId, siteId), eq(schema.pages.kind, 'event'), eq(schema.pages.status, 'published')))
        .orderBy(asc(schema.pages.position))
    const now = ukNow()
    const metas = rows.map(r => ({ r, meta: eventMetaOf(r) }))
    const limited = metas.filter(m => m.meta.places).map(m => m.r.id)
    const taken = await placesTaken(siteId, limited)
    return metas
        .flatMap(({ r, meta }) => eventOccurrences(meta, now).map(o => toEventCard(r.title, r.path, meta, o, placesLeft(meta, taken.get(r.id), o.key))))
        .sort((a, b) => a.key.localeCompare(b.key))
        .slice(0, limit)
}

export function toEventCard(title: string, path: string, meta: EventMeta, o: EventOccurrence, left: number | null): EventCard {
    return {
        ...o, title, path, left,
        category: meta.category, summary: meta.summary, cover: meta.cover, coverAlt: meta.coverAlt,
        place: meta.place, price: meta.price, who: meta.who, featured: meta.featured, places: meta.places
    }
}

/** An event as the Events screen shows it */
export function toEditorEvent(r: PageRow, taken?: Map<string, number>): EditorEvent {
    const meta = eventMetaOf(r)
    const upcoming = eventOccurrences(meta, ukNow())
    const full = meta.places ? upcoming.filter(o => placesLeft(meta, taken, o.key) === 0).length : 0
    return {
        id: r.id,
        title: r.title,
        slug: eventSlugOf(r.path),
        path: r.path,
        status: r.status,
        hasUnpublishedChanges: r.status === 'published' && JSON.stringify(r.blocks) !== JSON.stringify(r.publishedBlocks),
        event: meta,
        next: upcoming[0] ?? null,
        upcomingCount: upcoming.length,
        fullCount: full,
        /** Places taken on each date still to come (only for events with places) */
        taken: Object.fromEntries(taken ?? []),
        updatedAt: r.updatedAt.toISOString()
    }
}

/** The form new events use for enquiries: the site's "Event enquiry" form, made the first time if the plan has room */
export async function eventEnquiryForm(site: typeof schema.sites.$inferSelect): Promise<string | null> {
    const db = useDb()
    const forms = await db.select({ id: schema.forms.id, name: schema.forms.name }).from(schema.forms).where(eq(schema.forms.siteId, site.id))
    const existing = forms.find(f => f.name === 'Event enquiry')
    if (existing) return existing.id
    const { limits } = await payerLimits(site)
    if (forms.length >= limits.formsPerSite) return forms[0]?.id ?? null
    const clean = cleanFormInput({
        name: 'Event enquiry',
        fields: [
            { id: crypto.randomUUID(), label: 'Your name', kind: 'text', required: true },
            { id: crypto.randomUUID(), label: 'Email', kind: 'email', required: true },
            { id: crypto.randomUUID(), label: 'Phone', kind: 'phone', required: false },
            { id: crypto.randomUUID(), label: 'Anything we should know?', kind: 'textarea', required: false }
        ],
        submitLabel: 'Send',
        successMessage: 'Thanks, we’ve got your details. We’ll be in touch to confirm your place.'
    })
    const [form] = await db.insert(schema.forms).values({ siteId: site.id, ...clean }).returning({ id: schema.forms.id })
    return form?.id ?? null
}
