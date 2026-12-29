import { describe, expect, it } from 'vitest'
import { changesSites, edgeCacheable, edgeCacheKey, edgeCacheKind } from '../../server/utils/edgeCacheRules'
import { capPerHour } from '../../server/utils/viewQueue'
import { edgeCachedFetch } from '../../server/utils/edgeCacheFetch'

const kind = (url: string, cookie = '', method = 'GET') => edgeCacheKind({ method, url: new URL(url), cookie, appHost: 'slatecms.co.uk' })
const MEDIA = '/media/0b8f3c1e-1111-4a2b-9c3d-123456789abc/7d6e5f4a-2222-4b3c-8d9e-abcdef123456.webp'

describe('what Cloudflare may keep', () => {
    it('keeps client-site pages, page data and pictures for visitors', () => {
        expect(kind('https://bramble.slatecms.co.uk/')).toBe('page')
        expect(kind('https://www.brambleandoak.co.uk/services?utm=x')).toBe('page')
        expect(kind('https://bramble.slatecms.co.uk/api/public/page?path=/services')).toBe('page')
        expect(kind('https://bramble.slatecms.co.uk/api/public/blog/my-post')).toBe('page')
        expect(kind(`https://bramble.slatecms.co.uk${MEDIA}`)).toBe('media')
    })

    it('never keeps anything for signed-in people, changes or private calls', () => {
        expect(kind('https://bramble.slatecms.co.uk/', 'theme=dark; __Secure-better-auth.session_token=abc')).toBeNull()
        expect(kind('https://bramble.slatecms.co.uk/', 'better-auth.session_token=abc')).toBeNull()
        expect(kind('https://bramble.slatecms.co.uk/', '', 'POST')).toBeNull()
        expect(kind('https://bramble.slatecms.co.uk/api/public/forms/abc')).toBeNull()
        expect(kind('https://bramble.slatecms.co.uk/api/me')).toBeNull()
        expect(kind('https://bramble.slatecms.co.uk/_nuxt/entry.js')).toBeNull()
        expect(kind('http://bramble.localhost:3001/')).toBeNull()
    })

    it('never keeps customer account pages or calls', () => {
        expect(kind('https://bramble.slatecms.co.uk/account')).toBeNull()
        expect(kind('https://bramble.slatecms.co.uk/account/sign-in?t=abc')).toBeNull()
        expect(kind('https://bramble.slatecms.co.uk/api/public/account/me')).toBeNull()
        expect(kind('https://bramble.slatecms.co.uk/api/public/page?path=/account')).toBeNull()
        expect(kind('https://bramble.slatecms.co.uk/accounts-team')).toBe('page')
    })

    it('keeps only the signed-out public pages on Slate’s own address', () => {
        for (const p of ['/', '/guides', '/guides/website-rules', '/help', '/help/add-a-page', '/privacy', '/terms', '/api/marketing/showcase', '/api/marketing/guides', '/api/help/add-a-page']) {
            expect(kind(`https://slatecms.co.uk${p}`), p).toBe('page')
        }
        for (const p of ['/sites', '/admin', '/login', '/api/me', '/api/admin/costs', '/welcome']) expect(kind(`https://slatecms.co.uk${p}`), p).toBeNull()
        expect(kind('https://slatecms.co.uk/', 'better-auth.session_token=abc')).toBeNull()
    })

    it('keeps finished answers with nothing personal in them', () => {
        const res = (status: number, headers: Record<string, string>) => ({ status, headers: new Headers(headers) })
        expect(edgeCacheable(res(200, { 'content-type': 'text/html;charset=utf-8' }))).toBe(true)
        expect(edgeCacheable(res(301, { location: 'https://www.x.co.uk/' }))).toBe(true)
        expect(edgeCacheable(res(200, { 'content-type': 'text/html', 'set-cookie': 'a=b' }))).toBe(false)
        expect(edgeCacheable(res(200, { 'content-type': 'application/json', 'cache-control': 'private, max-age=300' }))).toBe(false)
        expect(edgeCacheable(res(503, { 'content-type': 'text/html' }))).toBe(false)
        expect(edgeCacheable(res(302, { location: '/' }))).toBe(false)
    })

    it('files pages under the build and the saved-changes version', () => {
        const u = new URL('https://bramble.slatecms.co.uk/about?x=1#top')
        expect(edgeCacheKey(u, 'page', '17', 'abc')).toBe('https://bramble.slatecms.co.uk/about?x=1&__slate_v=abc.17')
        expect(edgeCacheKey(u, 'page', '18', 'abc')).not.toBe(edgeCacheKey(u, 'page', '17', 'abc'))
        expect(edgeCacheKey(u, 'page', '17', 'def')).not.toBe(edgeCacheKey(u, 'page', '17', 'abc'))
        expect(edgeCacheKey(new URL(`https://b.slatecms.co.uk${MEDIA}`), 'media', '17', 'abc')).toBe(`https://b.slatecms.co.uk${MEDIA}`)
    })

    it('clears stored pages after a change, but not after visitors’ own calls', () => {
        expect(changesSites('PUT', '/api/sites/abc/pages/def', 200)).toBe(true)
        expect(changesSites('POST', '/api/stripe/webhook', 200)).toBe(true)
        expect(changesSites('DELETE', '/api/admin/sites/abc', 204)).toBe(true)
        expect(changesSites('POST', '/api/public/site-view', 204)).toBe(false)
        expect(changesSites('POST', '/api/public/forms/abc', 200)).toBe(false)
        expect(changesSites('POST', '/api/auth/sign-in/email', 200)).toBe(false)
        expect(changesSites('PUT', '/api/sites/abc/pages/def', 400)).toBe(false)
        expect(changesSites('GET', '/api/sites/abc', 200)).toBe(false)
    })
})

describe('waiting page views', () => {
    it('keeps at most the hourly limit per site and hour', () => {
        const at = Date.UTC(2026, 11, 23, 10, 0)
        const views = [...Array(5)].map((_, i) => ({ site: 'a', at: at + i })).concat([{ site: 'b', at }, { site: 'a', at: at + 3600000 }])
        const kept = capPerHour(views, v => v.site, 3)
        expect(kept.filter(v => v.site === 'a' && v.at < at + 3600000)).toHaveLength(3)
        expect(kept.filter(v => v.site === 'b')).toHaveLength(1)
        expect(kept.filter(v => v.at === at + 3600000)).toHaveLength(1)
    })
})

describe('the Worker’s cache step', () => {
    function fakeCache() {
        const store = new Map<string, Response>()
        return {
            store,
            match: async (r: RequestInfo | URL) => store.get(typeof r === 'string' ? r : (r as Request).url)?.clone(),
            put: async (r: RequestInfo | URL, res: Response) => { store.set(typeof r === 'string' ? r : (r as Request).url, res) }
        } as unknown as Pick<Cache, 'match' | 'put'> & { store: Map<string, Response> }
    }
    const setup = () => {
        const cache = fakeCache()
        let version = '1'
        let calls = 0
        const jobs: Promise<unknown>[] = []
        const deps = { cache, appHost: 'slatecms.co.uk', buildId: 'b1', version: async () => version, waitUntil: (p: Promise<unknown>) => { jobs.push(p) } }
        const next = async () => {
            calls++
            return new Response(`<html>page ${calls}</html>`, { headers: { 'content-type': 'text/html' } })
        }
        const get = async (url: string, cookie = '') => {
            const res = await edgeCachedFetch(new Request(url, { headers: cookie ? { cookie } : {} }), next, deps)
            await Promise.all(jobs)
            return res
        }
        return { get, bump: () => { version = String(Number(version) + 1) }, calls: () => calls, cache }
    }

    it('answers a repeat visit from the stored copy without asking the server', async () => {
        const t = setup()
        const first = await t.get('https://bramble.slatecms.co.uk/about')
        expect(first.headers.get('x-slate-cache')).toBe('miss')
        expect(first.headers.get('cache-control')).toBeNull()
        const second = await t.get('https://bramble.slatecms.co.uk/about')
        expect(second.headers.get('x-slate-cache')).toBe('hit')
        expect(await second.text()).toBe('<html>page 1</html>')
        // Browsers don't keep it: the page's own rules (none) come back
        expect(second.headers.get('cache-control')).toBeNull()
        expect(t.calls()).toBe(1)
    })

    it('shows a saved change straight away', async () => {
        const t = setup()
        await t.get('https://bramble.slatecms.co.uk/')
        t.bump()
        const after = await t.get('https://bramble.slatecms.co.uk/')
        expect(after.headers.get('x-slate-cache')).toBe('miss')
        expect(await after.text()).toBe('<html>page 2</html>')
    })

    it('always asks the server for signed-in owners', async () => {
        const t = setup()
        await t.get('https://bramble.slatecms.co.uk/')
        const owner = await t.get('https://bramble.slatecms.co.uk/', '__Secure-better-auth.session_token=x')
        expect(owner.headers.get('x-slate-cache')).toBeNull()
        expect(t.calls()).toBe(2)
    })
})
