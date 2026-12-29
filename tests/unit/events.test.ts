import { describe, expect, it } from 'vitest'
import { addDays, cleanEventMeta, eventOccurrences, formatTimes, occurrenceLabel, scheduleSummary, ukNow, weekdayOf } from '../../shared/utils/events'

describe('event dates', () => {
    it('knows the weekday and moves days across months', () => {
        expect(weekdayOf('2027-01-01')).toBe(4) // a Friday
        expect(weekdayOf('2027-01-04')).toBe(0) // a Monday
        expect(addDays('2027-01-30', 3)).toBe('2027-02-02')
    })

    it('writes times the brand way', () => {
        expect(formatTimes('09:00', '10:30')).toBe('9:00–10:30am')
        expect(formatTimes('11:00', '13:00')).toBe('11:00am–1:00pm')
        expect(formatTimes('14:00', '')).toBe('2:00pm')
        expect(formatTimes('', '')).toBe('')
        expect(occurrenceLabel({ date: '2027-01-05', start: '09:00', end: '10:30' }, '2027')).toBe('Tue 5 Jan · 9:00–10:30am')
        expect(occurrenceLabel({ date: '2027-01-05', start: '', end: '' }, '2026')).toBe('Tue 5 Jan 2027')
    })

    it('gives UK time, including summer time', () => {
        expect(ukNow(new Date('2027-01-05T09:30:00Z'))).toBe('2027-01-05T09:30')
        expect(ukNow(new Date('2027-07-05T09:30:00Z'))).toBe('2027-07-05T10:30')
    })
})

describe('cleaning event details', () => {
    it('fills defaults and drops bad dates, times and days', () => {
        const m = cleanEventMeta({
            schedule: 'repeat',
            dates: [{ date: '2027-02-30', start: '09:00' }],
            repeat: { days: [1, 1, 9, 3, -1, 'x'], times: [{ start: '12:30', end: '14:00' }, { start: '09:00', end: '08:00' }, { start: 'nine' }], from: '2027-01-04', until: '2026-12-01', skip: ['2027-01-07', 'bad'] },
            places: '12', price: ' £6 ', cover: 'javascript:alert(1)'
        })
        expect(m.schedule).toBe('repeat')
        expect(m.dates).toEqual([])
        expect(m.repeat).toEqual({ days: [1, 3], times: [{ start: '09:00', end: '' }, { start: '12:30', end: '14:00' }], from: '2027-01-04', until: '', skip: ['2027-01-07'] })
        expect(m.places).toBe(12)
        expect(m.price).toBe('£6')
        expect(m.cover).toBe('')
        expect(cleanEventMeta(null)).toMatchObject({ schedule: 'once', dates: [], places: 0, featured: false })
    })
})

describe('when events run', () => {
    const weekly = cleanEventMeta({
        schedule: 'repeat',
        repeat: { days: [1, 3, 5], times: [{ start: '09:00', end: '10:30' }, { start: '10:30', end: '12:00' }], from: '2027-01-04', until: '2027-01-17', skip: ['2027-01-07'] }
    })

    it('repeats on the chosen days and times, skipping days off', () => {
        const all = eventOccurrences(weekly)
        expect(all.map(o => o.key)).toEqual([
            '2027-01-05T09:00', '2027-01-05T10:30',
            '2027-01-09T09:00', '2027-01-09T10:30',
            '2027-01-12T09:00', '2027-01-12T10:30',
            '2027-01-14T09:00', '2027-01-14T10:30',
            '2027-01-16T09:00', '2027-01-16T10:30'
        ])
    })

    it('leaves out dates that have finished', () => {
        // 10am on Tue 5 Jan: the 9:00 session is still running, so it stays
        expect(eventOccurrences(weekly, '2027-01-05T10:00')[0]!.key).toBe('2027-01-05T09:00')
        expect(eventOccurrences(weekly, '2027-01-05T10:30')[0]!.key).toBe('2027-01-05T10:30')
        expect(eventOccurrences(weekly, '2027-01-17T00:00')).toEqual([])
    })

    it('keeps going for a year when there is no end date', () => {
        const open = cleanEventMeta({ schedule: 'repeat', repeat: { days: [5], times: [{ start: '10:00' }], from: '2027-01-02' } })
        const dates = eventOccurrences(open, '2027-01-01T12:00')
        expect(dates.length).toBe(53)
        expect(dates.at(-1)!.date <= '2028-01-01').toBe(true)
    })

    it('lists one-off dates in order', () => {
        const once = cleanEventMeta({ dates: [{ date: '2027-03-01', start: '18:00' }, { date: '2027-01-02', start: '10:00', end: '12:00' }] })
        expect(eventOccurrences(once).map(o => o.key)).toEqual(['2027-01-02T10:00', '2027-03-01T18:00'])
        expect(eventOccurrences(once, '2027-01-02T12:00').map(o => o.key)).toEqual(['2027-03-01T18:00'])
    })

    it('sums up the schedule in words', () => {
        expect(scheduleSummary(weekly)).toBe('Every Tue, Thu and Sat · 9:00am and 10:30am')
        expect(scheduleSummary(cleanEventMeta({ dates: [{ date: '2027-01-02', start: '10:00', end: '12:00' }] }), '2027')).toBe('Sat 2 Jan · 10:00am–12:00pm')
        expect(scheduleSummary(cleanEventMeta({ dates: [{ date: '2027-01-02' }, { date: '2027-01-09' }] }), '2027')).toBe('2 dates from Sat 2 Jan')
        expect(scheduleSummary(cleanEventMeta({ schedule: 'repeat' }))).toBe('Repeating, no days chosen yet')
    })
})
