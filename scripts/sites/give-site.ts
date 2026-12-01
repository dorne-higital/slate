// Puts a site on its own account, so it can later be handed to the client. Makes the account if the email is new:
// no password anyone knows (they choose one with "Forgot your password"), and no billing record, so the site stays
// free and is never paused until a plan or trial is set up for it. The platform admin's own membership is removed
// (admins can still open every site).
//
//   node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/sites/give-site.ts <site slug> <email> "<name>"          (dev)
//   node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/sites/give-site.ts <site slug> <email> "<name>" --prod   (live)
import { randomBytes } from 'node:crypto'
import { neon } from '@neondatabase/serverless'
import { hashPassword } from 'better-auth/crypto'

const prod = process.argv.includes('--prod')
const [slug, rawEmail, name] = process.argv.slice(2).filter(a => !a.startsWith('--'))
if (!slug || !rawEmail || !name) throw new Error('Usage: give-site.ts <site slug> <email> "<name>" [--prod]')
const email = rawEmail.trim().toLowerCase()
const url = prod ? process.env.PROD_DATABASE_URL_UNPOOLED : process.env.NUXT_DATABASE_URL
if (!url) throw new Error('Database address is not set')
const sql = neon(url)

const [site] = await sql`select id, name from sites where slug = ${slug} and deleted_at is null`
if (!site) throw new Error(`No site ${slug}`)

let [user] = await sql`select id, is_platform_admin from "user" where lower(email) = ${email}`
if (user?.is_platform_admin) throw new Error('That email belongs to a platform admin; use a separate account for the client')
if (!user) {
    const id = randomBytes(16).toString('hex')
    const password = await hashPassword(randomBytes(24).toString('base64url'))
    await sql.transaction([
        sql`insert into "user" (id, name, email, email_verified) values (${id}, ${name}, ${email}, true)`,
        sql`insert into account (id, account_id, provider_id, user_id, password) values (${randomBytes(16).toString('hex')}, ${id}, 'credential', ${id}, ${password})`
    ])
    user = { id }
    console.log(`Made the account ${email}`)
}

await sql.transaction([
    sql`update sites set billing_user_id = ${user.id}, updated_at = now() where id = ${site.id}`,
    sql`delete from site_members where site_id = ${site.id} and user_id in (select id from "user" where is_platform_admin)`,
    sql`insert into site_members (site_id, user_id, role) values (${site.id}, ${user.id}, 'owner') on conflict (site_id, user_id) do update set role = 'owner'`
])
console.log(`${site.name} now belongs to ${email} (${prod ? 'live' : 'dev'})`)
