/** The signed-in customer: their details and bookings on this site */
export default defineEventHandler(async (event) => {
    const site = await requireCustomerSite(event)
    const customer = await requireCustomer(event, site)
    const settings = cleanCustomerSettings(site.customers)
    const now = ukNow()
    const bookings = (await customerBookings(site.id, customer.email)).filter(b => !b.hidden).map(({ hidden, ...b }) => ({
        ...b,
        canCancel: b.upcoming && (b.state === 'held' || b.state === 'confirmed') && !b.eventCancelled && cancelAllowed(b.key, settings, now),
        canRemove: customerCanRemove(b)
    }))
    const business = cleanBusinessDetails(site.business ?? {})
    return {
        customer: { name: customer.name, email: customer.email, phone: customer.phone, initials: customerInitials(customer.name, customer.email) },
        bookings,
        cancel: { allowed: settings.cancel, hours: settings.cancelHours },
        contact: { phone: business.phone ?? '', email: business.email ?? '' },
        prefill: settings.prefill
    }
})
