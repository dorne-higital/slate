import { and, eq, ne } from 'drizzle-orm'

/** Event name, address and details (the page itself is edited in the page editor). */
export default defineEventHandler(async (event) => {
    const { site, user } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    const row = await requireEvent(site.id, getRouterParam(event, 'eventId')!)
    const b = await readBody<{ title?: string, slug?: string, event?: EventMeta }>(event)
    const set: Partial<typeof schema.pages.$inferInsert> = { updatedAt: new Date(), updatedBy: user.id }
    if (b.title !== undefined) {
        const title = String(b.title).trim().slice(0, 120)
        if (!title) throw createError({ statusCode: 400, statusMessage: 'Give the event a name' })
        set.title = title
    }
    if (b.slug !== undefined) {
        const slug = slugify(String(b.slug))
        if (!slug) throw createError({ statusCode: 400, statusMessage: 'The address needs some letters or numbers' })
        const path = `${EVENTS_PATH}/${slug}`
        const taken = await useDb().query.pages.findFirst({ where: and(eq(schema.pages.siteId, site.id), eq(schema.pages.path, path), ne(schema.pages.id, row.id)), columns: { id: true } })
        if (taken) throw createError({ statusCode: 409, statusMessage: 'Another page already uses that address' })
        set.path = path
    }
    if (b.event !== undefined) {
        const meta = cleanEventMeta(b.event)
        if (meta.schedule === 'repeat' && meta.repeat.days.length && !meta.repeat.from) throw createError({ statusCode: 400, statusMessage: 'Choose the date it starts from' })
        set.event = meta
    }
    const [updated] = await useDb().update(schema.pages).set(set).where(eq(schema.pages.id, row.id)).returning()
    const taken = eventMetaOf(updated!).places ? (await placesTaken(site.id, [row.id])).get(row.id) : undefined
    return toEditorEvent(updated!, taken)
})
