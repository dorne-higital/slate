import { describe, expect, it } from 'vitest'
import { addressParts, cleanBusinessDetails, hoursLines, hoursRows, joinAddress, mapPlace, openingHoursSpec } from '../../shared/utils/businessDetails'

const week = (o: Record<string, [string, string] | null>) => Object.fromEntries(Object.entries(o).map(([d, v]) => [d, v ? { open: v[0], close: v[1] } : { closed: true }]))

describe('business details', () => {
    it('keeps the words tidy and drops what isn’t allowed', () => {
        const b = cleanBusinessDetails({ phone: ' 01925 000000 ', email: 'NOT AN EMAIL', address: 'Unit 5\nBewsey Rd\n\n', hoursNote: 'x'.repeat(500), junk: 1 })
        expect(b.phone).toBe('01925 000000')
        expect(b.email).toBe('')
        expect(b.address).toBe('Unit 5\nBewsey Rd')
        expect(b.hoursNote).toHaveLength(200)
        expect(b).not.toHaveProperty('junk')
    })
    it('keeps a lower-case email', () => {
        expect(cleanBusinessDetails({ email: 'Hello@Connelly.co.uk' }).email).toBe('hello@connelly.co.uk')
    })
    it('keeps opening times as hh:mm, and days marked closed', () => {
        const b = cleanBusinessDetails({ hours: { mon: { open: '9:00', close: '17:30' }, tue: { open: 'noon', close: '5' }, sun: { closed: true }, funday: { open: '09:00', close: '10:00' } } })
        expect(b.hours.mon).toEqual({ open: '09:00', close: '17:30' })
        expect(b.hours.tue).toBeUndefined()
        expect(b.hours.sun).toEqual({ closed: true })
        expect(b.hours).not.toHaveProperty('funday')
    })
})

describe('opening hours in words', () => {
    it('groups days in a row with the same times', () => {
        const h = week({ mon: ['09:00', '17:00'], tue: ['09:00', '17:00'], wed: ['09:00', '17:00'], thu: ['09:00', '17:00'], fri: ['09:00', '16:00'], sat: ['10:00', '13:00'], sun: null })
        expect(hoursLines(h)).toEqual(['Monday to Thursday: 9am to 5pm', 'Friday: 9am to 4pm', 'Saturday: 10am to 1pm', 'Sunday: Closed'])
    })
    it('shows minutes when there are some, and noon as 12pm', () => {
        expect(hoursLines(week({ mon: ['08:30', '12:00'] }))).toEqual(['Monday: 8:30am to 12pm'])
    })
    it('leaves out days with nothing set, and gives nothing for no hours', () => {
        expect(hoursLines(week({ sat: ['10:00', '14:00'] }))).toEqual(['Saturday: 10am to 2pm'])
        expect(hoursLines({})).toEqual([])
    })
    it('describes the hours for Google (schema.org)', () => {
        const spec = openingHoursSpec(week({ mon: ['09:00', '17:00'], sun: null }))
        expect(spec).toEqual([{ '@type': 'OpeningHoursSpecification', 'dayOfWeek': 'https://schema.org/Monday', 'opens': '09:00', 'closes': '17:00' }])
    })
})

describe('opening hours as a table', () => {
    it('has a row per open day, and groups closed days next to each other', () => {
        const h = week({ mon: ['09:30', '16:00'], tue: ['09:30', '16:00'], wed: ['09:30', '16:00'], thu: ['09:30', '16:00'], fri: ['09:30', '15:00'], sat: null, sun: null })
        expect(hoursRows(h)).toEqual([
            { days: 'Monday', time: '09:30 - 16:00' },
            { days: 'Tuesday', time: '09:30 - 16:00' },
            { days: 'Wednesday', time: '09:30 - 16:00' },
            { days: 'Thursday', time: '09:30 - 16:00' },
            { days: 'Friday', time: '09:30 - 15:00' },
            { days: 'Sat / Sun', time: 'Closed' }
        ])
    })
    it('names a longer run of closed days by its ends', () => {
        expect(hoursRows(week({ mon: ['09:00', '17:00'], fri: null, sat: null, sun: null }))).toEqual([{ days: 'Monday', time: '09:00 - 17:00' }, { days: 'Fri to Sun', time: 'Closed' }])
    })
})

describe('mapPlace', () => {
    it('uses the address typed into the block, exactly as typed', () => {
        expect(mapPlace('Bewsey Business Centre\nWarrington', 'Unit 5\nBewsey Rd', 'Connelly Upholstery')).toEqual({ place: 'Bewsey Business Centre, Warrington', query: 'Bewsey Business Centre, Warrington' })
    })
    it('falls back to the address in Settings, searched with the business name so the right place is pinned', () => {
        expect(mapPlace('  ', 'Unit 5\nBewsey Rd\n\nWA5 0JU', 'Connelly Upholstery')).toEqual({ place: 'Unit 5, Bewsey Rd, WA5 0JU', query: 'Connelly Upholstery, Unit 5, Bewsey Rd, WA5 0JU' })
        expect(mapPlace(undefined, 'Unit 5', '')).toEqual({ place: 'Unit 5', query: 'Unit 5' })
    })
    it('is empty when there is no address anywhere', () => {
        expect(mapPlace('', '', 'Connelly Upholstery')).toEqual({ place: '', query: '' })
    })
})

describe('the address in parts', () => {
    it('keeps the parts sent from Settings and builds the address from them', () => {
        const b = cleanBusinessDetails({ street: ' Unit 5 \n\n Bewsey Rd ', town: ' Warrington ', postcode: 'wa5 1ab', address: 'ignored' })
        expect(b).toMatchObject({ street: 'Unit 5\nBewsey Rd', town: 'Warrington', postcode: 'WA5 1AB', address: 'Unit 5\nBewsey Rd\nWarrington\nWA5 1AB' })
    })
    it('takes a town on its own', () => {
        const b = cleanBusinessDetails({ street: '', town: 'Warrington', postcode: '' })
        expect(b.address).toBe('Warrington')
        expect(addressParts(b)).toEqual({ street: '', town: 'Warrington', postcode: '' })
    })
    it('leaves an address sent in one box as it was', () => {
        const b = cleanBusinessDetails({ address: '12 High St\nNorthwich\nCW9 5AA' })
        expect(b.address).toBe('12 High St\nNorthwich\nCW9 5AA')
        expect(b).not.toHaveProperty('town')
    })
    it('works out the parts of an address saved before', () => {
        expect(addressParts({ address: 'Warrington' })).toEqual({ street: '', town: 'Warrington', postcode: '' })
        expect(addressParts({ address: 'Unit 5\nBewsey Rd\nWarrington\nWA5 1AB' })).toEqual({ street: 'Unit 5\nBewsey Rd', town: 'Warrington', postcode: 'WA5 1AB' })
        expect(addressParts({ address: '12 High St, Northwich, CW9 5AA' })).toEqual({ street: '12 High St', town: 'Northwich', postcode: 'CW9 5AA' })
        expect(addressParts({ address: '12 High St\nNorthwich' })).toEqual({ street: '12 High St', town: 'Northwich', postcode: '' })
        expect(addressParts({ address: '' })).toEqual({ street: '', town: '', postcode: '' })
    })
    it('joins the parts a line each', () => {
        expect(joinAddress({ street: 'Unit 5', town: 'Warrington', postcode: '' })).toBe('Unit 5\nWarrington')
    })
})
