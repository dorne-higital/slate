import { eq } from 'drizzle-orm'

/**
 * Platform admins: remove a deleted site for good now, rather than waiting for its 30 days to run out.
 * Only deleted sites, and the site's name must be typed to confirm. It can't be restored after this.
 */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const siteId = getRouterParam(event, 'siteId')!
    if (!isUuid(siteId)) throw createError({ statusCode: 404, statusMessage: 'Site not found' })
    const [site] = await useDb().select({ id: schema.sites.id, name: schema.sites.name, deletedAt: schema.sites.deletedAt }).from(schema.sites).where(eq(schema.sites.id, siteId))
    if (!site) throw createError({ statusCode: 404, statusMessage: 'Site not found' })
    if (!site.deletedAt) throw createError({ statusCode: 400, statusMessage: 'Delete the site first. Only deleted sites can be removed for good.' })
    const body = await readBody<{ confirm?: unknown } | null>(event).catch(() => null)
    const confirm = typeof body?.confirm === 'string' ? body.confirm.trim().toLowerCase() : ''
    if (confirm !== site.name.trim().toLowerCase()) throw createError({ statusCode: 400, statusMessage: `Type ${site.name} to confirm.` })
    await purgeSites([site.id])
    console.log('[purge] site removed by admin', JSON.stringify({ siteId: site.id, by: user.id }))
    return { ok: true }
})
