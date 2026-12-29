import { and, eq, max } from 'drizzle-orm'

/** A new draft event at /events/{slug}, one-off or repeating, with a starter page: about it, then an enquiry form. */
export default defineEventHandler(async (event) => {
    const { site, user } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'editor')
    const body = await readBody<{ title?: string, schedule?: string }>(event)
    const title = String(body.title ?? '').trim().slice(0, 120)
    if (!title) throw createError({ statusCode: 400, statusMessage: 'Give the event a name' })
    await requirePageRoom(site)

    const db = useDb()
    const base = `${EVENTS_PATH}/${slugify(title) || 'event'}`
    let path = base
    for (let n = 2; await db.query.pages.findFirst({ where: and(eq(schema.pages.siteId, site.id), eq(schema.pages.path, path)), columns: { id: true } }); n++) path = `${base}-${n}`

    const formId = await eventEnquiryForm(site)
    const block = (type: string, props: Record<string, unknown> = {}) => ({ ...newBlock(type), props: { ...newBlock(type).props, ...props } })
    const blocks = cleanBlocks([
        block('eventHeader'),
        block('text', { eyebrow: '', heading: 'About this event', body: 'Say what happens, who it’s for and anything people should bring.' }),
        block('form', { eyebrow: '', heading: 'Register your interest', intro: 'Pick a date and leave your details. We’ll be in touch to confirm.', formId: formId ?? '', sectionAnchor: 'enquire', sectionBg: 'soft' })
    ])
    const [{ last } = { last: 0 }] = await db.select({ last: max(schema.pages.position) }).from(schema.pages).where(eq(schema.pages.siteId, site.id))
    const [row] = await db.insert(schema.pages).values({
        siteId: site.id, title, path, kind: 'event', event: blankEventMeta(body.schedule === 'repeat' ? 'repeat' : 'once', ukNow().slice(0, 10)),
        position: (last ?? 0) + 1, status: 'draft', blocks, updatedBy: user.id
    }).returning()
    return toEditorEvent(row!)
})
