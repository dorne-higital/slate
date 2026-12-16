import { desc, eq } from 'drizzle-orm'

/**
 * Replies to the guides site's "Project enquiry" form (slatecms.co.uk's home page while Slate is closed), newest first.
 * The headline answers are found by question so they survive the questions being reworded. ?format=csv downloads every answer.
 * Platform admins only.
 */
export default defineEventHandler(async (event) => {
    requirePlatformAdmin(await requireUser(event))
    const site = await marketingSite()
    const form = site ? await marketingEnquiryForm(site.id) : null
    if (!site || !form) return { available: false, siteId: null, formId: null, enquiries: [] }

    const rows = await useDb().select().from(schema.formReplies)
        .where(eq(schema.formReplies.formId, form.id))
        .orderBy(desc(schema.formReplies.createdAt))

    const questions = form.fields.filter(f => f.kind !== 'step' && f.kind !== 'files')
    const label = (test: (f: FormField) => boolean) => questions.find(test)?.label
    const keys = {
        name: label(f => f.kind === 'text'),
        email: label(f => f.kind === 'email'),
        phone: label(f => f.kind === 'phone'),
        business: label(f => /business name|company/i.test(f.label)),
        need: label(f => /need|help/i.test(f.label)),
        budget: label(f => /budget/i.test(f.label)),
        when: label(f => /when|timing|ready/i.test(f.label))
    }
    const pick = (data: Record<string, string>, key?: string) => (key ? data[key] : '') || null

    if (getQuery(event).format === 'csv') {
        // Every question ever answered, current ones first
        const labels = [...new Set([...questions.map(f => f.label), ...rows.flatMap(r => Object.keys(r.data))])]
        const cell = (v: string | null | undefined) => `"${String(v ?? '').replace(/"/g, '""').replace(/^([=+\-@])/, '\'$1')}"`
        setResponseHeader(event, 'content-type', 'text/csv; charset=utf-8')
        setResponseHeader(event, 'content-disposition', 'attachment; filename="slate-enquiries.csv"')
        return [['Sent', ...labels].map(cell).join(','), ...rows.map(r => [r.createdAt.toISOString(), ...labels.map(l => r.data[l])].map(cell).join(','))].join('\n')
    }

    return {
        available: true,
        siteId: site.id,
        formId: form.id,
        enquiries: rows.map(r => ({
            id: r.id,
            createdAt: r.createdAt.toISOString(),
            read: !!r.readAt,
            name: pick(r.data, keys.name),
            email: pick(r.data, keys.email),
            phone: pick(r.data, keys.phone),
            business: pick(r.data, keys.business),
            need: pick(r.data, keys.need),
            budget: pick(r.data, keys.budget),
            when: pick(r.data, keys.when)
        }))
    }
})
