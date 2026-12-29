import { describe, expect, it } from 'vitest'
import { cleanFormEmail, DEFAULT_FORM_EMAIL, FORM_EMAIL_MESSAGE_MAX, formEmailParts, senderName } from '../../shared/utils/formEmail'

const form = { name: 'Get in touch', fields: [{ label: 'Your name', kind: 'text' as const }, { label: 'Email', kind: 'email' as const }, { label: 'Message', kind: 'textarea' as const }] }

describe('form emails', () => {
    it('defaults to showing the person, with their name in the subject', () => {
        expect(formEmailParts(null, 'Connelly Upholstery', form, { 'Your name': 'Jane Smith', 'Email': 'j@x.test' }))
            .toMatchObject({ fromName: 'Jane Smith', subject: 'New message from Jane Smith' })
        expect(cleanFormEmail({})).toEqual(DEFAULT_FORM_EMAIL)
    })

    it('uses the owner’s subject and sender choice', () => {
        const s = { ...DEFAULT_FORM_EMAIL, from: 'site' as const, subject: 'New contact form submission from {name} ({form})' }
        expect(formEmailParts(s, 'Connelly Upholstery', form, { 'Your name': 'Jane Smith' }))
            .toMatchObject({ fromName: 'Connelly Upholstery via Slate', subject: 'New contact form submission from Jane Smith (Get in touch)' })
    })

    it('falls back when there’s no name', () => {
        expect(formEmailParts(null, 'Bramble', form, {})).toMatchObject({ fromName: 'Bramble via Slate', subject: 'New message from someone' })
    })

    it('finds the name from first and last name questions, but not a business name', () => {
        const fields = [{ label: 'Business name', kind: 'text' as const }, { label: 'First name', kind: 'text' as const }, { label: 'Last name', kind: 'text' as const }]
        expect(senderName(fields, { 'Business name': 'Acme', 'First name': 'Jane', 'Last name': 'Smith' })).toBe('Jane Smith')
        expect(senderName([{ label: 'Name', kind: 'text' }], { Name: 'Jo "Bob" <x>\nY' })).toBe('Jo Bob x Y')
    })

    it('cleans what’s saved', () => {
        expect(cleanFormEmail({ from: 'robot', subject: '  ' })).toEqual(DEFAULT_FORM_EMAIL)
        expect(cleanFormEmail({ from: 'site', subject: 'Hi\n{name}' })).toMatchObject({ from: 'site', subject: 'Hi {name}' })
        expect(cleanFormEmail({ subject: 'x'.repeat(300) }).subject).toHaveLength(150)
    })

    it('keeps the standard message and the Open in Slate button unless changed', () => {
        expect(DEFAULT_FORM_EMAIL).toMatchObject({ message: '', button: true })
        const p = formEmailParts(null, 'Bramble', form, { 'Your name': 'Jane Smith' }, 'Contact')
        expect(p.message).toBe('Someone sent your Get in touch form on Contact.')
        expect(p.button).toBe(true)
        expect(formEmailParts(null, 'Bramble', form, {}).message).toBe('Someone sent your Get in touch form.')
    })

    it('uses the owner’s own message, with {name}, {form} and {page} filled in', () => {
        const s = cleanFormEmail({ message: 'Hi Paul,\n\n{name} has asked about {form} on {page}.', button: false })
        const p = formEmailParts(s, 'Connelly Upholstery', form, { 'Your name': 'Jane Smith' }, 'Contact')
        expect(p.message).toBe('Hi Paul,\n\nJane Smith has asked about Get in touch on Contact.')
        expect(p.button).toBe(false)
        expect(formEmailParts(s, 'Connelly Upholstery', form, {}, null).message).toBe('Hi Paul,\n\nsomeone has asked about Get in touch on your website.')
    })

    it('cleans the message: trims, keeps paragraphs, drops extra blank lines and caps the length', () => {
        expect(cleanFormEmail({ message: '  Hello\r\n\r\n\r\n\r\nThere  ' }).message).toBe('Hello\n\nThere')
        expect(cleanFormEmail({ message: 'x'.repeat(5000) }).message).toHaveLength(FORM_EMAIL_MESSAGE_MAX)
        expect(cleanFormEmail({ message: 42, button: 'no' })).toMatchObject({ message: '', button: true })
        expect(cleanFormEmail({ button: false }).button).toBe(false)
    })
})
