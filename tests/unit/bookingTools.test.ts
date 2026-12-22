import { describe, expect, it } from 'vitest'
import { BOOKING_TOOLS, findBookingTool, type BookingKey } from '../../shared/utils/bookingTools'
import { cleanIntegrationValue, INTEGRATIONS } from '../../shared/utils/integrations'

describe('booking apps', () => {
    it('every app has an Integrations card and a link check', () => {
        for (const t of BOOKING_TOOLS) {
            expect(INTEGRATIONS.find(i => i.key === t.key)?.category).toBe('bookings')
        }
    })

    it('takes each app’s own links and refuses look-alikes', () => {
        const ok: [string, string, string][] = [
            ['setmore', 'yourbusiness.setmore.com', 'https://yourbusiness.setmore.com/'],
            ['simplybook', 'https://bramble.simplybook.me/v2/', 'https://bramble.simplybook.me/v2/'],
            ['acuity', 'https://bramble.as.me', 'https://bramble.as.me/'],
            ['acuity', 'https://app.acuityscheduling.com/schedule.php?owner=123', 'https://app.acuityscheduling.com/schedule.php?owner=123'],
            ['square', 'https://book.squareup.com/appointments/abc/location/def/services', 'https://book.squareup.com/appointments/abc/location/def/services'],
            ['phorest', 'https://www.phorest.com/salon/bramble', 'https://www.phorest.com/salon/bramble'],
            ['booksy', 'booksy.com/en-gb/12345_bramble', 'https://booksy.com/en-gb/12345_bramble'],
            ['cliniko', 'https://bramble.cliniko.com/bookings', 'https://bramble.cliniko.com/bookings'],
            ['resdiary', 'https://booking.resdiary.com/widget/Standard/Bramble/123', 'https://booking.resdiary.com/widget/Standard/Bramble/123'],
            ['opentable', 'https://www.opentable.co.uk/r/bramble-london#x', 'https://www.opentable.co.uk/r/bramble-london']
        ]
        for (const [key, raw, want] of ok) expect(cleanIntegrationValue(key as BookingKey, raw), `${key} ${raw}`).toBe(want)
        expect(cleanIntegrationValue('booksy', 'https://booksy.com.evil.example/x')).toBeNull()
        expect(cleanIntegrationValue('cliniko', 'https://cliniko.com.evil.example/bookings')).toBeNull()
        expect(cleanIntegrationValue('opentable', 'https://www.opentable.co.uk/')).toBeNull()
        expect(cleanIntegrationValue('setmore', 'https://evil.example/setmore.com')).toBeNull()
    })

    it('shows only apps that allow it inside the page; the rest are a button', () => {
        const inPage = (key: string, link: string) => findBookingTool(key)!.inPage(link)
        expect(inPage('setmore', 'https://x.setmore.com/')).toBe(true)
        expect(inPage('acuity', 'https://x.as.me/')).toBe(true)
        expect(inPage('booksy', 'https://booksy.com/en-gb/1_x')).toBe(false)
        expect(inPage('phorest', 'https://www.phorest.com/salon/x')).toBe(false)
        expect(inPage('resdiary', 'https://booking.resdiary.com/widget/Standard/X/1')).toBe(true)
        expect(inPage('resdiary', 'https://www.resdiary.com/restaurant/x')).toBe(false)
        expect(inPage('treatwell', 'https://widget.treatwell.co.uk/place/x/')).toBe(true)
        expect(inPage('treatwell', 'https://www.treatwell.co.uk/place/x/')).toBe(false)
    })

    it('keeps Calendly first so existing sites pick the same app', () => {
        expect(BOOKING_TOOLS.slice(0, 4).map(t => t.key)).toEqual(['calendly', 'timely', 'fresha', 'treatwell'])
    })
})
