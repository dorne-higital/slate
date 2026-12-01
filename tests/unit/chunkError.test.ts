import { describe, expect, it } from 'vitest'
import { isChunkError } from '../../app/utils/chunkError'

describe('isChunkError', () => {
    it('spots the errors browsers give when a file from an older version is gone', () => {
        expect(isChunkError(new Error('Failed to fetch dynamically imported module: https://x.slatecms.co.uk/_nuxt/BfSnTDTM.js'))).toBe(true)
        expect(isChunkError(new TypeError('Importing a module script failed.'))).toBe(true)
        expect(isChunkError(new Error('error loading dynamically imported module: https://x/_nuxt/a.js'))).toBe(true)
        expect(isChunkError(new Error('Unable to preload CSS for /_nuxt/a.css'))).toBe(true)
        expect(isChunkError({ message: 'Failed to fetch dynamically imported module: /_nuxt/a.js', statusCode: 500 })).toBe(true)
    })
    it('leaves other errors alone', () => {
        expect(isChunkError(new Error('Page not found'))).toBe(false)
        expect(isChunkError(null)).toBe(false)
        expect(isChunkError('boom')).toBe(false)
    })
})
