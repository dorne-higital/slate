/**
 * The enquiry chat on slatecms.co.uk. Its questions come from the guides site's "Project enquiry" form (so they can be
 * edited there), but the answers become an application in Admin → Applications, like Get started.
 */
export default defineEventHandler(async (event) => {
    const site = await marketingSite()
    const form = site ? await marketingEnquiryForm(site.id) : null
    if (!site || !form) throw createError({ statusCode: 503, statusMessage: 'The enquiry form isn’t working right now. Please email hello@slatecms.co.uk instead.' })
    const body = await readBody<FormSubmission & { turnstile?: string, source?: unknown, demo?: unknown }>(event)
    const thanks = { ok: true, message: form.successMessage }
    // Bots: pretend it worked so they don't retry, but keep nothing
    if (body.website) return thanks
    if (typeof body.startedAt === 'number' && Date.now() - body.startedAt < 2000) return thanks
    const result = validateSubmission(form, body.answers ?? {})
    if (!result.ok) throw createError({ statusCode: 400, statusMessage: result.message, data: { fieldId: result.fieldId } })
    if (!await verifyTurnstile(body.turnstile, requestIp(event))) throw createError({ statusCode: 400, statusMessage: TURNSTILE_FAILED })
    const a = applicationFromEnquiry(result.data)
    if (!a.email || !a.name) throw createError({ statusCode: 400, statusMessage: 'Please give your name and email so Dan can reply.' })
    const problem = await checkEmailAddress(a.email)
    if (problem) throw createError({ statusCode: 400, statusMessage: problem })
    // The demo they came from, if it's one on the front page
    const demo = await showcaseBySlug(body.demo)
    if (demo) a.demo = demo.slug
    await saveApplication(a, { source: body.source, via: 'enquiry' })
    return thanks
})
