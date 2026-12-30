import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import type { H3Event } from 'h3'

let cached: ReturnType<typeof create> | undefined

function create() {
    const config = useRuntimeConfig()
    const appHost = config.public.appHost
    const protocol = appHost.startsWith('localhost') ? 'http' : 'https'
    return betterAuth({
        secret: config.betterAuthSecret,
        baseURL: `${protocol}://${appHost}`,
        // Locally, `yarn dev` may land on any of these ports, whatever NUXT_PUBLIC_APP_HOST says
        ...(import.meta.dev ? { trustedOrigins: [3000, 3001, 3002, 3003, 3004, 3005, 3006].map(p => `http://localhost:${p}`) } : {}),
        database: drizzleAdapter(useDb(), {
            provider: 'sqlite',
            schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification }
        }),
        emailAndPassword: {
            enabled: true,
            minPasswordLength: 10,
            resetPasswordTokenExpiresIn: 3600,
            revokeSessionsOnPasswordReset: true,
            // Straight to Slate's own reset page (it checks the token when they save), not Better Auth's /api/auth redirect
            sendResetPassword: async ({ user, token }) => {
                await sendPasswordResetEmail(user.email, user.name, appUrl(`/reset-password?token=${encodeURIComponent(token)}`))
            }
        },
        // Every new account gets a "confirm your email" link. They can use Slate straight away,
        // but emailing invites and buying domains wait until it's confirmed.
        emailVerification: {
            sendOnSignUp: true,
            autoSignInAfterVerification: true,
            expiresIn: 3 * 24 * 3600,
            sendVerificationEmail: async ({ user, url }) => {
                await sendVerifyEmail(user.email, user.name, url)
            }
        },
        // Bot check on the endpoints people can hammer (sign-up has its own, in /api/signup)
        hooks: {
            before: createAuthMiddleware(async (ctx) => {
                if (ctx.path !== '/sign-in/email' && ctx.path !== '/request-password-reset' && ctx.path !== '/send-verification-email') return
                // Calls made by our own server code (no incoming request) aren't from a browser
                if (!ctx.request) return
                const token = ctx.headers?.get('x-turnstile-token')
                const ip = ctx.headers?.get('cf-connecting-ip')
                if (!await verifyTurnstile(token, ip)) throw new APIError('BAD_REQUEST', { message: TURNSTILE_FAILED })
            })
        },
        user: {
            additionalFields: {
                // input: false → can never be set through sign-up or profile updates
                isPlatformAdmin: { type: 'boolean', defaultValue: false, input: false }
            }
        }
    })
}

export function useAuth() {
    if (!cached) cached = create()
    return cached
}

export async function getSessionUser(event: H3Event) {
    const session = await useAuth().api.getSession({ headers: event.headers })
    return session?.user ?? null
}

export async function requireUser(event: H3Event) {
    const user = await getSessionUser(event)
    if (!user) throw createError({ statusCode: 401, statusMessage: 'Please log in' })
    // Remembered for the error log, so an error can say who hit it
    event.context.user = { id: user.id }
    return user
}

/** Some things (emailing invites, buying domains) wait until the account's email is confirmed. */
export function requireVerifiedEmail(user: { emailVerified?: boolean | null, isPlatformAdmin?: boolean | null }) {
    if (!user.emailVerified && !user.isPlatformAdmin) {
        throw createError({ statusCode: 403, statusMessage: 'Please confirm your email address first. Use the link we emailed you when you signed up, or press Send the link again.' })
    }
}
