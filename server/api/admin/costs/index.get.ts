/** Admin's running-costs row: Resend's email quota and Cloudflare's usage. Platform admins only; each part fails on its own */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    requirePlatformAdmin(user)
    const fresh = getQuery(event).fresh === '1'
    const why = (e: unknown) => (e as { statusMessage?: string }).statusMessage || 'Couldn’t reach it. Try again in a minute.'
    const [resend, cloudflare] = await Promise.all([
        resendUsage(fresh).then(usage => ({ setUp: usage !== null, usage, error: '' }), e => ({ setUp: true, usage: null, error: why(e) })),
        cloudflareUsage(fresh).then(card => ({ setUp: card !== null, card, error: '' }), e => ({ setUp: true, card: null, error: why(e) }))
    ])
    return { resend, cloudflare }
})
