import { describe, expect, it } from 'vitest'
import { cleanFormEmail, DEFAULT_FORM_EMAIL, formEmailParts, senderName } from '../../shared/utils/formEmail'

const form = { name: 'Get in touch', fields: [{ label: 'Your name', kind: 'text' as const }, { label: 'Email', kind: 'email' as const }, { label: 'Message', kind: 'textarea' as const }] }

describe('form emails', () => {
    it('defaults to showing the person, with their name in the subject', () => {
        expect(formEmailParts(null, 'Connelly Upholstery', form, { 'Your name': 'Jane Smith', 'Email': 'j@x.test' }))
            .toEqual({ fromName: 'Jane Smith', subject: 'New message from Jane Smith' })
        expect(cleanFormEmail({})).toEqual(DEFAULT_FORM_EMAIL)
    })

    it('uses the owner’s subject and sender choice', () => {
        const s = { from: 'site' as const, subject: 'New contact form submission from {name} ({form})' }
        expect(formEmailParts(s, 'Connelly Upholstery', form, { 'Your name': 'Jane Smith' }))
            .toEqual({ fromName: 'Connelly Upholstery via Slate', subject: 'New contact form submission from Jane Smith (Get in touch)' })
    })

    it('falls back when there’s no name', () => {
        expect(formEmailParts(null, 'Bramble', form, {})).toEqual({ fromName: 'Bramble via Slate', subject: 'New message from someone' })
    })

    it('finds the name from first and last name questions, but not a business name', () => {
        const fields = [{ label: 'Business name', kind: 'text' as const }, { label: 'First name', kind: 'text' as const }, { label: 'Last name', kind: 'text' as const }]
        expect(senderName(fields, { 'Business name': 'Acme', 'First name': 'Jane', 'Last name': 'Smith' })).toBe('Jane Smith')
        expect(senderName([{ label: 'Name', kind: 'text' }], { Name: 'Jo "Bob" <x>\nY' })).toBe('Jo Bob x Y')
    })

    it('cleans what’s saved', () => {
        expect(cleanFormEmail({ from: 'robot', subject: '  ' })).toEqual(DEFAULT_FORM_EMAIL)
        expect(cleanFormEmail({ from: 'site', subject: 'Hi\n{name}' })).toEqual({ from: 'site', subject: 'Hi {name}' })
        expect(cleanFormEmail({ subject: 'x'.repeat(300) }).subject).toHaveLength(150)
    })
})
