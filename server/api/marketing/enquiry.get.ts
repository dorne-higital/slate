/** The questions on slatecms.co.uk's enquiry page, from the guides site's "Project enquiry" form. */
export default defineEventHandler(async () => {
    const site = await marketingSite()
    const form = site ? await marketingEnquiryForm(site.id) : null
    if (!form) return { available: false, form: null }
    return {
        available: true,
        form: { id: form.id, name: form.name, fields: form.fields, submitLabel: form.submitLabel, successMessage: form.successMessage }
    }
})
