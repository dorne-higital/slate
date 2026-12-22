import { eq } from 'drizzle-orm'

/** Sets the plan for whoever pays for this site: features, price (0 = free), period and how they pay. */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    const id = String(getRouterParam(event, 'siteId'))
    const site = isUuid(id) ? await useDb().query.sites.findFirst({ where: eq(schema.sites.id, id) }) : null
    if (!site || site.deletedAt) throw createError({ statusCode: 404, statusMessage: 'Site not found' })
    const input = cleanPlanInput(await readBody(event))
    if (!input.ok) throw createError({ statusCode: 400, statusMessage: input.message })
    const { user, outcome } = await setClientPlan(site, input.value)
    return { ok: true, outcome, billTo: user.email }
})
