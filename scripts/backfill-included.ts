/**
 * Copies each client's current plan into what their agreement includes (billing_accounts.included), once, when the
 * plan tiers go. Dry run by default: it prints what it would set and changes nothing.
 *
 *   node --env-file=.env --experimental-strip-types --no-warnings scripts/backfill-included.ts            dev, dry run
 *   … scripts/backfill-included.ts --apply                                                               dev, writes
 *   … scripts/backfill-included.ts --prod                                                                live, dry run
 *   … scripts/backfill-included.ts --prod --apply                                                        live, writes (ask Dan first)
 *
 * The tier is custom_plan, or plan. Accounts with neither (trials, Slate's own) are left on the defaults.
 * Page packs are the payer's sites' extra_page_packs; extra sites come from their Stripe subscription (read only).
 * It also lists subscriptions that still bill page packs or extra sites, so Dan can fold them into one price.
 */
import { neon } from '@neondatabase/serverless'
import { includedFromTier } from '../shared/utils/included.ts'

const prod = process.argv.includes('--prod')
const apply = process.argv.includes('--apply')
const url = prod ? process.env.PROD_DATABASE_URL_UNPOOLED : process.env.NUXT_DATABASE_URL
if (!url) throw new Error(prod ? 'PROD_DATABASE_URL_UNPOOLED is not set' : 'NUXT_DATABASE_URL is not set')
// Live subscriptions can only be read with the live key: PROD_STRIPE_SECRET_KEY, never the test one in .env
const KEY = (prod ? process.env.PROD_STRIPE_SECRET_KEY : process.env.STRIPE_SECRET_KEY ?? process.env.NUXT_STRIPE_SECRET_KEY) ?? ''
const sql = neon(url)

async function subscription(id: string): Promise<Record<string, any> | null> {
    if (!KEY) return null
    const r = await fetch(`https://api.stripe.com/v1/subscriptions/${id}`, { headers: { authorization: `Bearer ${KEY}`, 'stripe-version': '2024-06-20' } })
    if (!r.ok) console.error(`  couldn’t read subscription ${id} from Stripe (${r.status}); extra sites read as 0`)
    return r.ok ? await r.json() as Record<string, any> : null
}

const rows = await sql`
    select b.user_id, u.email, coalesce(b.custom_plan, b.plan) as tier, b.stripe_subscription_id,
        (select coalesce(sum(s.extra_page_packs), 0)::int from sites s where s.billing_user_id = b.user_id and s.deleted_at is null) as packs
    from billing_accounts b join "user" u on u.id = b.user_id
    where b.included is null and u.is_platform_admin = false
    order by u.email` as { user_id: string, email: string, tier: string | null, stripe_subscription_id: string | null, packs: number }[]

console.error(`${prod ? 'LIVE' : 'dev'} database, ${apply ? 'writing' : 'dry run'}${KEY ? '' : ', no Stripe key (extra sites read as 0)'}`)
const updates: { userId: string, included: ReturnType<typeof includedFromTier> }[] = []
const toFold: string[] = []
for (const r of rows) {
    if (!r.tier) {
        console.log(`${r.email}: no plan, stays on the defaults`)
        continue
    }
    const sub = r.stripe_subscription_id ? await subscription(r.stripe_subscription_id) : null
    const items = (sub?.items?.data ?? []) as Record<string, any>[]
    const extraSites = items.filter(i => /^slate_extra_site_/.test(i.price?.lookup_key ?? '')).reduce((n, i) => n + (i.quantity ?? 1), 0)
    if (items.some(i => /^slate_extra_/.test(i.price?.lookup_key ?? ''))) toFold.push(`${r.email} (${sub!.id})`)
    const included = includedFromTier(r.tier, r.packs, extraSites)
    updates.push({ userId: r.user_id, included })
    console.log(`${r.email}: ${r.tier}, ${r.packs} page packs, ${extraSites} extra sites → ${JSON.stringify(included)}`)
}

console.log(`\n${updates.length} accounts to fill`)
if (toFold.length) console.log(`Subscriptions still billing page packs or extra sites (save their price in Admin › Clients to fold them into one):\n  ${toFold.join('\n  ')}`)

if (apply && updates.length) {
    await sql.transaction(updates.map(u => sql`update billing_accounts set included = ${JSON.stringify(u.included)}::jsonb, updated_at = now() where user_id = ${u.userId} and included is null`))
    console.log(`Wrote ${updates.length}.`)
}
