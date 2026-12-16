import { describe, expect, it } from 'vitest'
import { canChat } from '../../shared/utils/formChat'
import { cleanFormInput, readDateAnswer, validateSubmission, type FormField } from '../../shared/utils/forms'

const today = new Date('2026-12-16T10:00:00Z')

describe('date questions', () => {
    it('reads a single date as words', () => {
        expect(readDateAnswer('2026-12-20', false, today)).toEqual({ ok: true, text: 'Sun 20 Dec 2026' })
    })

    it('reads a start and end date, with the number of nights', () => {
        expect(readDateAnswer('2026-12-20/2026-12-27', true, today)).toEqual({ ok: true, text: 'Sun 20 Dec 2026 to Sun 27 Dec 2026 (7 nights)' })
        expect(readDateAnswer('2026-12-20/2026-12-21', true, today)).toEqual({ ok: true, text: 'Sun 20 Dec 2026 to Mon 21 Dec 2026 (1 night)' })
    })

    it('treats a missing or same end date as one day', () => {
        expect(readDateAnswer('2026-12-20/', true, today)).toEqual({ ok: true, text: 'Sun 20 Dec 2026' })
        expect(readDateAnswer('2026-12-20/2026-12-20', true, today)).toEqual({ ok: true, text: 'Sun 20 Dec 2026' })
    })

    it('ignores an end date when the question doesn’t ask for one', () => {
        expect(readDateAnswer('2026-12-20/2026-12-27', false, today)).toEqual({ ok: true, text: 'Sun 20 Dec 2026' })
    })

    it('says what to do about a bad date', () => {
        expect(readDateAnswer('20/12/2026', false, today)).toMatchObject({ ok: false, message: 'Please pick a date.' })
        expect(readDateAnswer('2026-02-30', false, today)).toMatchObject({ ok: false, message: 'Please pick a date.' })
        expect(readDateAnswer('2026-12-01', false, today)).toMatchObject({ ok: false, message: 'Please pick a date from today onwards.' })
        expect(readDateAnswer('2026-12-27/2026-12-20', true, today)).toMatchObject({ ok: false, message: 'The end date is before the start date. Please check them.' })
        expect(readDateAnswer('2026-12-20/2028-12-20', true, today)).toMatchObject({ ok: false, message: 'Please pick dates less than a year apart.' })
    })

    it('accepts yesterday, for visitors in a time zone behind ours', () => {
        expect(readDateAnswer('2026-12-15', false, today).ok).toBe(true)
    })

    it('keeps the end date setting only on date questions', () => {
        const { fields } = cleanFormInput({ fields: [
            { label: 'Dates', kind: 'date', range: true },
            { label: 'Day', kind: 'date' },
            { label: 'Name', kind: 'text', range: true }
        ] })
        expect(fields.map(f => [f.kind, f.range])).toEqual([['date', true], ['date', undefined], ['text', undefined]])
    })

    it('checks and words the answer when a form is sent', () => {
        const fields: FormField[] = [{ id: 'd', label: 'Dates needed', kind: 'date', required: true, range: true }]
        expect(validateSubmission({ fields }, { d: '' })).toMatchObject({ ok: false, fieldId: 'd', message: 'Please fill in “Dates needed”.' })
        expect(validateSubmission({ fields }, { d: 'next week' })).toMatchObject({ ok: false, fieldId: 'd', message: 'Please pick a date.' })
        const sent = validateSubmission({ fields }, { d: '2099-12-20/2099-12-27' })
        expect(sent).toMatchObject({ ok: true, data: { 'Dates needed': 'Sun 20 Dec 2099 to Sun 27 Dec 2099 (7 nights)' } })
    })

    it('shows forms with a date question as a normal form, not a chat', () => {
        expect(canChat([{ id: 'd', label: 'Date', kind: 'date', required: false }])).toBe(false)
    })
})
