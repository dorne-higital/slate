import { eq } from 'drizzle-orm'

/** General settings: site name, reply email, form and customer emails (Emails), business details, taking the site offline, and which optional sections show in the CMS. */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!, 'admin')
    const b = await readBody<{ name?: string, replyEmail?: string | null, offline?: boolean, socials?: SiteSocials, hiddenSections?: string[], business?: unknown, formEmail?: unknown, emails?: unknown }>(event)
    const set: Partial<typeof schema.sites.$inferInsert> = { updatedAt: new Date() }

    if (b.name !== undefined) {
        const name = String(b.name).trim().slice(0, 80)
        if (!name) throw createError({ statusCode: 400, statusMessage: 'Your site needs a name' })
        set.name = name
    }
    if (b.replyEmail !== undefined) {
        const email = String(b.replyEmail ?? '').trim().toLowerCase()
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw createError({ statusCode: 400, statusMessage: 'That email address doesn’t look right' })
        set.replyEmail = email || null
    }
    if (b.formEmail !== undefined) set.formEmail = cleanFormEmail(b.formEmail)
    if (b.emails !== undefined) set.emails = cleanSiteEmails(b.emails)
    if (b.offline !== undefined) set.offline = b.offline === true
    if (b.socials !== undefined) set.socials = cleanSocials(b.socials)
    if (b.business !== undefined) set.business = cleanBusinessDetails(b.business)
    if (b.hiddenSections !== undefined) set.hiddenSections = cleanHiddenSections(b.hiddenSections)

    const [updated] = await useDb().update(schema.sites).set(set).where(eq(schema.sites.id, site.id)).returning()
    return { name: updated!.name, replyEmail: updated!.replyEmail, formEmail: cleanFormEmail(updated!.formEmail), emails: cleanSiteEmails(updated!.emails), offline: updated!.offline, socials: updated!.socials ?? {}, hiddenSections: updated!.hiddenSections, business: cleanBusinessDetails(updated!.business ?? {}) }
})
