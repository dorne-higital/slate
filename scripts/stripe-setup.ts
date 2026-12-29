/**
 * Makes Stripe ready for Slate. Safe to run again any time:
 *   yarn stripe:setup               — the "Slate website" product and the customer portal
 *   yarn stripe:setup --webhook URL — also creates the webhook endpoint (secret goes to stdout as JSON only)
 *
 * There are no plan tiers: each client's price is agreed in Admin › Clients and made then, on the one
 * slate_website product. The old Starter, Business and Studio products, page packs and coupons are left as
 * they are, because subscriptions made before may still use them; a client moves off them when their price changes.
 * Output is one JSON line: { portalConfig, webhookSecret? }. Progress goes to stderr.
 */

const KEY = process.env.STRIPE_SECRET_KEY ?? process.env.NUXT_STRIPE_SECRET_KEY
if (!KEY) throw new Error('STRIPE_SECRET_KEY is not set')
const log = (...a: unknown[]) => console.error(...a)

function encode(params: Record<string, unknown>, prefix = '', out = new URLSearchParams()) {
    for (const [k, v] of Object.entries(params)) {
        if (v === undefined || v === null) continue
        const key = prefix ? `${prefix}[${k}]` : k
        if (Array.isArray(v)) v.forEach((item, i) => typeof item === 'object' ? encode(item as Record<string, unknown>, `${key}[${i}]`, out) : out.append(`${key}[${i}]`, String(item)))
        else if (typeof v === 'object') encode(v as Record<string, unknown>, key, out)
        else out.append(key, String(v))
    }
    return out
}
async function api(method: string, path: string, params: Record<string, unknown> = {}, allow404 = false): Promise<any> {
    const body = encode(params)
    const res = await fetch(`https://api.stripe.com/v1/${path}${method === 'GET' && body.size ? `?${body}` : ''}`, {
        method,
        headers: { 'authorization': `Bearer ${KEY}`, 'content-type': 'application/x-www-form-urlencoded', 'stripe-version': '2024-06-20' },
        body: method === 'GET' ? undefined : body
    })
    const data = await res.json() as any
    if (res.status === 404 && allow404) return null
    if (!res.ok) throw new Error(`${method} ${path}: ${data.error?.message}`)
    return data
}

const mode = /^(sk|rk)_live_/.test(KEY) ? 'LIVE' : 'test'
log(`Stripe ${mode} mode`)
{
    const productId = 'slate_website'
    const want = { name: 'Slate website', description: 'Your website on Slate, as agreed with you' }
    const product = await api('GET', `products/${productId}`, {}, true)
    if (!product) {
        await api('POST', 'products', { id: productId, ...want })
        log(`  made product ${productId}`)
    } else if (product.name !== want.name || product.description !== want.description || !product.active) {
        await api('POST', `products/${productId}`, { ...want, active: true })
        log(`  updated product ${productId}`)
    }
}

// Customer portal: card, billing details and invoices. Prices are set by Slate (Admin › Clients) and cancelled in Slate's Billing page, which asks why
const portal = {
    business_profile: { headline: 'Manage your Slate plan' },
    features: {
        customer_update: { enabled: true, allowed_updates: ['name', 'email', 'address', 'tax_id'] },
        invoice_history: { enabled: true },
        payment_method_update: { enabled: true },
        subscription_cancel: { enabled: false },
        subscription_update: { enabled: false }
    },
    metadata: { slate: '1' }
}
const configs = (await api('GET', 'billing_portal/configurations', { limit: 100 })).data as any[]
let config = configs.find(c => c.metadata?.slate === '1' && c.active)
config = config ? await api('POST', `billing_portal/configurations/${config.id}`, portal) : await api('POST', 'billing_portal/configurations', portal)
log(`  portal configuration ready`)

const out: { portalConfig: string, webhookSecret?: string } = { portalConfig: config.id }
const i = process.argv.indexOf('--webhook')
if (i > 0) {
    const url = process.argv[i + 1]
    const events = ['checkout.session.completed', 'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted']
    const endpoints = (await api('GET', 'webhook_endpoints', { limit: 100 })).data as any[]
    const found = endpoints.find(e => e.url === url)
    if (found) {
        await api('POST', `webhook_endpoints/${found.id}`, { enabled_events: events, disabled: false })
        log(`  webhook already exists for ${url} (secret unchanged)`)
    } else {
        const created = await api('POST', 'webhook_endpoints', { url, enabled_events: events, api_version: '2024-06-20', description: 'Slate subscriptions' })
        out.webhookSecret = created.secret
        log(`  made webhook for ${url}`)
    }
}
console.log(JSON.stringify(out))
