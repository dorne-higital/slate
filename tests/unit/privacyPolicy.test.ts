import { describe, expect, it } from 'vitest'
import { privacyPolicyText, type PrivacyInput } from '../../shared/utils/privacyPolicy'

const base: PrivacyInput = { siteName: 'Bramble & Oak', business: { address: '1 High Street\nChester\nCH1 1AA', email: 'hello@bramble.test' }, forms: [], integrations: {}, connections: [] }

describe('the privacy policy Slate writes', () => {
    it('names the business and how to reach it, and covers rights and the ICO', () => {
        const t = privacyPolicyText(base)
        expect(t).toContain('Bramble & Oak, 1 High Street, Chester, CH1 1AA')
        expect(t).toContain('email us at hello@bramble.test')
        expect(t).toContain('ico.org.uk')
        expect(t).toContain('## Your rights')
        expect(t).not.toContain('!')
    })

    it('lists what each form asks, but not page breaks', () => {
        const t = privacyPolicyText({ ...base, forms: [{ name: 'Get in touch', fields: [{ label: 'Your name', kind: 'text' }, { label: 'Step 2', kind: 'step' }, { label: 'Email address', kind: 'email' }, { label: 'Photos', kind: 'files' }] }] })
        expect(t).toContain('**When you fill in our Get in touch form:** we receive your answers (Your name and Email address) and any files you attach')
        expect(t).not.toContain('Step 2')
    })

    it('covers only the tools that are switched on', () => {
        const plain = privacyPolicyText(base)
        expect(plain).toContain('doesn’t use advertising or tracking cookies')
        expect(plain).toContain('Visitor numbers')
        expect(plain).not.toContain('Google Analytics')

        const busy = privacyPolicyText({ ...base, integrations: { ga4: 'G-ABC123', timely: 'bramble', stats: 'off' }, connections: ['mailchimp', 'slack'] })
        expect(busy).toContain('Google Analytics only sets cookies if you accept them')
        expect(busy).toContain('Cookie settings at the bottom of every page')
        expect(busy).toContain('through Timely')
        expect(busy).toContain('Mailchimp')
        expect(busy).toContain('Slack, where we receive new messages')
        expect(busy).not.toContain('Visitor numbers')
    })

    it('says how to get in touch when there’s no email address', () => {
        expect(privacyPolicyText({ ...base, business: {}, forms: [{ name: 'Contact', fields: [{ label: 'Name', kind: 'text' }] }] })).toContain('use the contact form on this website')
        expect(privacyPolicyText({ ...base, business: { phone: '01234 567890' } })).toContain('call us on 01234 567890')
        expect(privacyPolicyText({ ...base, business: {}, integrations: { stats: 'off' } })).toContain('This website doesn’t ask for any personal information.')
    })
})
