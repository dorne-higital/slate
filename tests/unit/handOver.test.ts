import { describe, expect, it } from 'vitest'
import { cleanHandOver, withoutPreviewStrip } from '../../shared/utils/handOver'

describe('hand over a site', () => {
    it('needs a name and a proper email, and tidies them', () => {
        expect(cleanHandOver({ name: '  Jo Bloggs ', email: ' Jo@Example.co.uk ', goLive: true })).toEqual({ value: { name: 'Jo Bloggs', email: 'jo@example.co.uk', goLive: true } })
        expect(cleanHandOver({ name: '', email: 'jo@example.co.uk' })).toEqual({ error: 'Add their name' })
        expect(cleanHandOver({ name: 'Jo', email: 'jo@example' })).toEqual({ error: 'That email address doesn’t look right' })
        expect(cleanHandOver(null)).toEqual({ error: 'Add their name' })
        expect(cleanHandOver({ name: 'Jo', email: 'jo@example.com', goLive: 'yes' })).toEqual({ value: { name: 'Jo', email: 'jo@example.com', goLive: false } })
    })

    it('takes off the preview message and keeps the business’s own strip text', () => {
        expect(withoutPreviewStrip({ headerStrip: true, headerStripLeft: 'A website preview for Oscar’s, made with Slate', headerStripRight: 'Culcheth · dog grooming', headerStripDot: true }))
            .toEqual({ headerStrip: true, headerStripLeft: 'Culcheth · dog grooming', headerStripRight: '', headerStripDot: true })
        expect(withoutPreviewStrip({ headerStrip: true, headerStripLeft: 'A website preview for Oscar’s, made with Slate', headerStripDot: true }))
            .toEqual({ headerStrip: false, headerStripLeft: '', headerStripRight: '', headerStripDot: true })
    })

    it('turns the strip off when the preview text sits alone on the right', () => {
        expect(withoutPreviewStrip({ headerStrip: true, headerStripLeft: '', headerStripRight: 'A preview site for CK Bell', headerStripDot: true }))
            .toEqual({ headerStrip: false, headerStripLeft: '', headerStripRight: '', headerStripDot: true })
    })

    it('keeps the left text when the preview text is on the right', () => {
        expect(withoutPreviewStrip({ headerStrip: true, headerStripLeft: 'Open today', headerStripRight: 'A preview site for CK Bell' }))
            .toEqual({ headerStrip: true, headerStripLeft: 'Open today', headerStripRight: '' })
    })

    it('knows the newer wording too', () => {
        expect(withoutPreviewStrip({ headerStrip: true, headerStripLeft: 'A preview site for CK Bell Gas Engineers and Plumbing', headerStripRight: 'Northwich' }))
            .toEqual({ headerStrip: true, headerStripLeft: 'Northwich', headerStripRight: '' })
    })

    it('leaves a strip that isn’t a preview message alone', () => {
        const theme = { headerStrip: true, headerStripLeft: 'Open 7 days', headerStripRight: 'Call 01925 000000' }
        expect(withoutPreviewStrip(theme)).toBe(theme)
        expect(withoutPreviewStrip(null)).toEqual({})
    })
})
