import { describe, expect, it } from 'vitest'
import { isForeignError } from '../../shared/utils/foreignError'

describe('isForeignError', () => {
    it('spots errors from in-app browsers and browser extensions, not from Slate', () => {
        expect(isForeignError('Error invoking postMessage: Java object is gone', 'Error: x\n    at sendDataToNative (iabjs://navigation_performance_logger_android:1:11722)')).toBe(true)
        expect(isForeignError('boom', 'at x (chrome-extension://abc/content.js:1:2)')).toBe(true)
        expect(isForeignError('boom', 'x@moz-extension://abc/inject.js:3:4')).toBe(true)
        expect(isForeignError('boom', 'x@safari-web-extension://abc/inject.js:3:4')).toBe(true)
        expect(isForeignError('Java object is gone', '')).toBe(true)
    })
    it('keeps errors from the site itself', () => {
        expect(isForeignError('Cannot read properties of undefined', 'at setup (https://x.slatecms.co.uk/_app/BfSnTDTM.js:1:2)')).toBe(false)
        expect(isForeignError('boom', '')).toBe(false)
    })
})
