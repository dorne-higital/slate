import { eq } from 'drizzle-orm'

/** Your details: name and phone (the email is how they sign in, so it stays) */
export default defineEventHandler(async (event) => {
    const site = await requireCustomerSite(event)
    requireSameOriginHost(event)
    const customer = await requireCustomer(event, site)
    const body = await readBody<{ name?: unknown, phone?: unknown }>(event).catch(() => null)
    const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
    const name = text(body?.name, 120)
    const phone = text(body?.phone, 40)
    if (phone && !/^[\d\s()+-]{6,}$/.test(phone)) throw createError({ statusCode: 400, statusMessage: 'Enter a phone number using numbers, spaces and + only.' })
    const [saved] = await useDb().update(schema.customers).set({ name, phone }).where(eq(schema.customers.id, customer.id)).returning()
    setHiCookie(event, saved!)
    return { name: saved!.name, email: saved!.email, phone: saved!.phone, initials: customerInitials(saved!.name, saved!.email) }
})
