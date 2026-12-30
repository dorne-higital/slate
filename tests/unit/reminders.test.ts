import { describe, expect, it } from 'vitest'
import { cleanReminderInput, readReminders, splitReminders } from '../../shared/utils/reminders'

const r = (id: string, showFrom: string) => ({ id, text: `Reminder ${id}`, link: '', showFrom, createdAt: '2026-12-30T12:00:00.000Z' })

describe('admin reminders', () => {
    it('keeps a message, a safe link and a date', () => {
        expect(cleanReminderInput({ text: '  Cancel Neon  ', link: 'console.neon.tech', showFrom: '2027-01-10' })).toEqual({ text: 'Cancel Neon', link: 'https://console.neon.tech', showFrom: '2027-01-10' })
        expect(cleanReminderInput({ text: 'Check the admin', link: '/admin/system', showFrom: '2027-01-10' })).toMatchObject({ link: '/admin/system' })
        expect(cleanReminderInput({ text: 'x', link: 'javascript:alert(1)', showFrom: '2027-01-10' })).toMatchObject({ link: '' })
    })

    it('says what to fix when the message or date is missing or wrong', () => {
        expect(cleanReminderInput({ text: ' ', showFrom: '2027-01-10' })).toBe('Write what the reminder should say.')
        expect(cleanReminderInput({ text: 'x', showFrom: '' })).toBe('Choose the date it should appear.')
        expect(cleanReminderInput({ text: 'x', showFrom: '2027-02-30' })).toBe('Choose the date it should appear.')
        expect(cleanReminderInput({ text: 'x'.repeat(301), showFrom: '2027-01-10' })).toBe('Keep the reminder to 300 characters.')
    })

    it('shows reminders from their date (UK), the oldest first, and keeps later ones waiting', () => {
        const { due, upcoming } = splitReminders([r('b', '2027-01-10'), r('a', '2026-12-31'), r('c', '2027-03-01')], '2027-01-10')
        expect(due.map(x => x.id)).toEqual(['a', 'b'])
        expect(upcoming.map(x => x.id)).toEqual(['c'])
    })

    it('reads what was saved, dropping anything broken', () => {
        expect(readReminders(null)).toEqual([])
        expect(readReminders([r('a', '2027-01-10'), { id: 'x' }, 'junk'])).toEqual([r('a', '2027-01-10')])
    })
})
