import { describe, expect, it } from 'vitest'
import { backupsCheck, databaseCheck, deployCheck, domainsCheck, emailCheck, errorsCheck, paymentsCheck, worstLevel } from '../../shared/utils/adminHealth'

const run = (over: Record<string, unknown>) => ({ name: 'Workers Builds: slate', status: 'completed', conclusion: 'success', details_url: 'https://dash.cloudflare.com/build/1', ...over })
const quota = (used: number, limit: number | null) => ({ used, limit, resetsAt: '' })

describe('the admin health line', () => {
    it('reads the latest Cloudflare build from GitHub, and never says red when it couldn’t check', () => {
        expect(deployCheck([run({})])).toMatchObject({ key: 'deploy', label: 'Deploy', level: 'ok', text: 'The latest change is live.' })
        expect(deployCheck([run({ status: 'in_progress', conclusion: null })])).toMatchObject({ level: 'ok', text: 'Deploying the latest change now.' })
        expect(deployCheck([{ name: 'Lint', status: 'completed', conclusion: 'failure' }, run({ conclusion: 'failure' })]))
            .toMatchObject({ level: 'bad', text: 'The latest deploy failed. Retry it in Cloudflare.', link: 'https://dash.cloudflare.com/build/1' })
        expect(deployCheck([run({ conclusion: 'timed_out' })]).level).toBe('bad')
        expect(deployCheck([{ name: 'Lint', status: 'completed', conclusion: 'success' }])).toMatchObject({ level: 'unknown', text: 'No Cloudflare build found for the latest change.' })
        expect(deployCheck(null)).toMatchObject({ level: 'unknown', text: 'Couldn’t check GitHub just now.' })
    })

    it('flags Stripe events that didn’t reach Slate', () => {
        expect(paymentsCheck({ configured: true, failed: 0 })).toMatchObject({ key: 'payments', level: 'ok', text: 'Every Stripe event reached Slate this week.' })
        expect(paymentsCheck({ configured: true, failed: 1 })).toMatchObject({ level: 'warn', text: '1 Stripe event didn’t reach Slate this week.', link: 'https://dashboard.stripe.com/webhooks' })
        expect(paymentsCheck({ configured: true, failed: 2, live: false }).link).toBe('https://dashboard.stripe.com/test/webhooks')
        expect(paymentsCheck({ configured: true, failed: 3 }).text).toBe('3 Stripe events didn’t reach Slate this week.')
        expect(paymentsCheck({ configured: true, failed: null })).toMatchObject({ level: 'unknown', text: 'Couldn’t check Stripe just now.' })
        expect(paymentsCheck({ configured: false, failed: null })).toMatchObject({ level: 'unknown', text: 'Stripe isn’t set up on this server.' })
    })

    it('watches the database: answering, size and what it costs', () => {
        const d1 = (sizeGb: number, projectedExtra = 0) => ({ rowsRead: 1e6, rowsWritten: 2e4, sizeGb, extra: 0, projectedExtra })
        expect(databaseCheck(true, d1(0.013))).toMatchObject({ key: 'database', level: 'ok', text: '13 MB of 10 GB, nothing extra to pay.', link: '/admin/system' })
        expect(databaseCheck(true, d1(1.5, 0.42))).toMatchObject({ level: 'warn', text: 'On track to go past what your plan includes, about $0.42 extra.' })
        expect(databaseCheck(true, d1(8.4))).toMatchObject({ level: 'warn', text: '8.4 GB of 10 GB. A database can’t grow past 10 GB.' })
        expect(databaseCheck(false, d1(0.013))).toMatchObject({ level: 'bad', text: 'The database isn’t answering. Check Cloudflare’s status page.' })
        expect(databaseCheck(true, null)).toMatchObject({ level: 'ok', text: 'Answering. Add the Cloudflare analytics token to see its size.' })
    })

    it('watches Resend’s free limits', () => {
        expect(emailCheck({ daily: quota(2, 100), monthly: quota(17, 3000) })).toMatchObject({ key: 'email', level: 'ok', text: '17 of 3,000 emails this month.' })
        expect(emailCheck({ daily: quota(85, 100), monthly: quota(400, 3000) })).toMatchObject({ level: 'warn', text: 'Nearly at Resend’s free limit.' })
        expect(emailCheck({ daily: quota(100, 100), monthly: quota(400, 3000) })).toMatchObject({ level: 'bad', text: 'Resend has stopped sending until the limit resets.' })
        expect(emailCheck({ daily: quota(5, null), monthly: quota(900, null) }).text).toBe('900 emails this month.')
        expect(emailCheck(null)).toMatchObject({ level: 'unknown', text: 'Resend isn’t set up on this server.' })
    })

    it('covers errors, backups and domains', () => {
        expect(errorsCheck(0)).toMatchObject({ key: 'errors', level: 'ok', text: 'No new errors in the last day.' })
        expect(errorsCheck(2)).toMatchObject({ level: 'warn', text: '2 kinds of error in the last day.', link: '/admin/errors' })
        expect(errorsCheck(1).text).toBe('1 kind of error in the last day.')
        const now = Date.parse('2026-12-30T12:00:00Z')
        expect(backupsCheck('2026-12-30T02:00:00Z', now)).toMatchObject({ key: 'backups', level: 'ok', text: 'Last backup 30 Dec.' })
        expect(backupsCheck('2026-12-24T02:00:00Z', now)).toMatchObject({ level: 'warn', text: 'The last backup is 6 days old.', link: '/admin/backups' })
        expect(backupsCheck(null, now)).toMatchObject({ level: 'bad', text: 'There are no backups yet.' })
        expect(domainsCheck(0, 0)).toMatchObject({ key: 'domains', level: 'ok', text: 'Every domain is working.' })
        expect(domainsCheck(1, 1)).toMatchObject({ level: 'bad', text: '2 domains need you.', link: '/admin/domains' })
        expect(domainsCheck(0, 1).text).toBe('1 domain needs you.')
    })

    it('sums up as the worst level, where not being able to check doesn’t count as a problem', () => {
        const at = (level: 'ok' | 'warn' | 'bad' | 'unknown') => ({ key: 'x', label: 'X', level, text: '', link: '' })
        expect(worstLevel([at('ok'), at('unknown')])).toBe('ok')
        expect(worstLevel([at('ok'), at('warn'), at('unknown')])).toBe('warn')
        expect(worstLevel([at('warn'), at('bad')])).toBe('bad')
    })
})
