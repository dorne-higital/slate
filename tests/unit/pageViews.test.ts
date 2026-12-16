import { describe, expect, it } from 'vitest'
import { cleanView, describeAgent } from '../../shared/utils/pageViews'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const MAC_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const WIN_EDGE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
const FIREFOX_LINUX = 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'
const GOOGLEBOT = 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
const HEADLESS = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36'

describe('page view: who looked', () => {
    it('names the device, browser and system', () => {
        expect(describeAgent(IPHONE)).toEqual({ device: 'Mobile', browser: 'Safari', os: 'iOS' })
        expect(describeAgent(MAC_CHROME)).toEqual({ device: 'Desktop', browser: 'Chrome', os: 'macOS' })
        expect(describeAgent(WIN_EDGE)).toEqual({ device: 'Desktop', browser: 'Edge', os: 'Windows' })
        expect(describeAgent(ANDROID)).toEqual({ device: 'Mobile', browser: 'Chrome', os: 'Android' })
        expect(describeAgent(IPAD)).toEqual({ device: 'Tablet', browser: 'Safari', os: 'iPadOS' })
        expect(describeAgent(FIREFOX_LINUX)).toEqual({ device: 'Desktop', browser: 'Firefox', os: 'Linux' })
    })

    it('drops robots and headless browsers', () => {
        expect(describeAgent(GOOGLEBOT)).toBeNull()
        expect(describeAgent(HEADLESS)).toBeNull()
        expect(describeAgent('curl/8.4.0')).toBeNull()
        expect(describeAgent('')).toBeNull()
    })
})

describe('page view: what the browser sent', () => {
    it('keeps a public page, a referring site and the visit flag', () => {
        expect(cleanView({ path: '/pricing', ref: 'www.Google.co.uk', visit: true }, 'slatecms.co.uk'))
            .toEqual({ path: '/pricing', ref: 'www.google.co.uk', visit: true })
    })

    it('drops query strings and trailing slashes from the path', () => {
        expect(cleanView({ path: '/features/?utm_source=x#top', visit: false }, 'slatecms.co.uk')).toEqual({ path: '/features', ref: null, visit: false })
        expect(cleanView({ path: '/', visit: false }, 'slatecms.co.uk')!.path).toBe('/')
    })

    it('ignores the CMS, admin and account pages', () => {
        for (const path of ['/sites', '/sites/abc/pages', '/admin', '/admin/marketing', '/account', '/invite/xyz'])
            expect(cleanView({ path, visit: true }, 'slatecms.co.uk')).toBeNull()
    })

    it('ignores bad paths', () => {
        expect(cleanView({ path: 'https://evil.example/', visit: true }, 'slatecms.co.uk')).toBeNull()
        expect(cleanView({ path: '/' + 'a'.repeat(400), visit: true }, 'slatecms.co.uk')).toBeNull()
        expect(cleanView({}, 'slatecms.co.uk')).toBeNull()
        expect(cleanView(null, 'slatecms.co.uk')).toBeNull()
    })

    it('treats Slate itself as no referrer', () => {
        expect(cleanView({ path: '/', ref: 'slatecms.co.uk', visit: true }, 'slatecms.co.uk')!.ref).toBeNull()
        expect(cleanView({ path: '/', ref: 'www.slatecms.co.uk', visit: true }, 'slatecms.co.uk')!.ref).toBeNull()
    })
})
