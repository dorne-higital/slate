/** Changes where everything @slatecms.co.uk is forwarded. Platform admins only. */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    if (!user.isPlatformAdmin) throw createError({ statusCode: 404, statusMessage: 'Not found' })
    const { to } = await readBody<{ to?: string }>(event)
    const email = String(to ?? '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw createError({ statusCode: 400, statusMessage: 'Enter an email address, like you@gmail.com' })
    if (email.endsWith(`@${stripPort(useRuntimeConfig().public.appHost)}`)) throw createError({ statusCode: 400, statusMessage: 'Choose an inbox outside slatecms.co.uk, or mail would go round in circles.' })
    try {
        await changeSlateMailTo(email)
    } catch (err) {
        const e = err as { statusCode?: number, message?: string }
        if (e.statusCode) throw err
        throw createError({ statusCode: 502, statusMessage: `Saved, but Cloudflare didn’t take the change: ${e.message ?? 'no answer'}. Press “Check again” in a minute.` })
    }
    return slateEmailStatus()
})
