import { describe, expect, it } from 'vitest'
import { ADS_TXT_MAX, cleanAdsTxt, cleanSiteSeo } from '../../shared/utils/seo'

describe('app-ads.txt', () => {
    it('keeps the lines as pasted, tidied', () => {
        expect(cleanAdsTxt('  google.com, pub-1, DIRECT, f08c47fec0942fa0  \r\n\r\n\nfoo.com, 2, RESELLER\n'))
            .toBe('google.com, pub-1, DIRECT, f08c47fec0942fa0\nfoo.com, 2, RESELLER')
    })

    it('drops anything that is not plain text, and caps the length', () => {
        expect(cleanAdsTxt('google.com,​ pub-1 <b>')).toBe('google.com, pub-1 <b>')
        expect(cleanAdsTxt(42)).toBe('')
        expect(cleanAdsTxt('x'.repeat(ADS_TXT_MAX + 10)).length).toBe(ADS_TXT_MAX)
    })

    it('is saved with the SEO settings only when there is something', () => {
        expect(cleanSiteSeo({ appAdsTxt: '  \n ' })).toEqual({})
        expect(cleanSiteSeo({ appAdsTxt: 'google.com, pub-1, DIRECT' })).toEqual({ appAdsTxt: 'google.com, pub-1, DIRECT' })
    })
})
