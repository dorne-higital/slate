import { eq } from 'drizzle-orm'

/** Dan's own notes about a client (what was agreed and when). Never shown to the client. */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    const site = await clientSite(getRouterParam(event, 'siteId')!)
    const { payer } = await clientPayer(site)
    const { notes } = await readBody<{ notes?: unknown }>(event)
    const text = String(notes ?? '').trim()
    if (text.length > 2000) throw createError({ statusCode: 400, statusMessage: 'Notes can be up to 2,000 characters. Shorten them and save again.' })
    await useDb().update(schema.billingAccounts).set({ adminNotes: text || null, updatedAt: new Date() }).where(eq(schema.billingAccounts.userId, payer.id))
    return { notes: text }
})
