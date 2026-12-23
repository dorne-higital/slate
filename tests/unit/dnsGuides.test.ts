import { describe, expect, it } from 'vitest'
import { DNS_PROVIDERS, fillDnsStep, findDnsProvider, finishSteps, providerFromNameservers } from '../../shared/utils/dnsGuides'

describe('domain guides', () => {
    it('works out who runs a domain’s DNS from its nameservers', () => {
        expect(providerFromNameservers(['ns51.domaincontrol.com.', 'ns52.domaincontrol.com.'])).toBe('godaddy')
        expect(providerFromNameservers(['ns.123-reg.co.uk', 'ns2.123-reg.co.uk'])).toBe('123reg')
        expect(providerFromNameservers(['ns1045.ui-dns.de', 'ns1078.ui-dns.com'])).toBe('ionos')
        expect(providerFromNameservers(['dns1.registrar-servers.com'])).toBe('namecheap')
        expect(providerFromNameservers(['ns1.dns-parking.com'])).toBe('hostinger')
        expect(providerFromNameservers(['NS-CLOUD-A1.GOOGLEDOMAINS.COM'])).toBe('squarespace')
        expect(providerFromNameservers(['ada.ns.cloudflare.com', 'bob.ns.cloudflare.com'])).toBe('cloudflare')
        expect(providerFromNameservers(['ns1.livedns.co.uk'])).toBeNull()
        expect(providerFromNameservers([])).toBeNull()
        // Netlify shares NS1's nameservers, so only its SOA record tells it apart
        expect(providerFromNameservers(['dns1.p04.nsone.net'], 'dns1.p01.nsone.net. domains+netlify.netlify.com. 1751381547 43200 7200 1209600 3600')).toBe('netlify')
        expect(providerFromNameservers(['dns1.p04.nsone.net'], 'dns1.p04.nsone.net. hostmaster.nsone.net. 1 43200 7200 1209600 3600')).toBeNull()
        expect(providerFromNameservers(['ns1.dns-parking.com'], '')).toBe('hostinger')
        // A lookalike isn't a match
        expect(providerFromNameservers(['ns1.notdomaincontrol.com'])).toBeNull()
    })
    it('falls back to the general guide', () => {
        expect(findDnsProvider('godaddy').name).toBe('GoDaddy')
        expect(findDnsProvider('nope').key).toBe('other')
        expect(findDnsProvider(undefined).key).toBe('other')
    })
    it('fills in the domain and Slate’s address in every step', () => {
        expect(fillDnsStep('Point www to {target}, then forward {root} to https://www.{root}', 'connelly.co.uk', 'sites.slatecms.co.uk'))
            .toBe('Point www to sites.slatecms.co.uk, then forward connelly.co.uk to https://www.connelly.co.uk')
        expect(finishSteps('connelly.co.uk')[0]).toContain('www.connelly.co.uk')
    })
    it('gives every guide the www record, the TXT record and a forwarding step, and a source to check it against', () => {
        for (const p of DNS_PROVIDERS) {
            expect(p.steps.filter(s => s.records === 'cname'), p.key).toHaveLength(1)
            expect(p.steps.filter(s => s.records === 'txt'), p.key).toHaveLength(1)
            if (!p.keepRoot) expect(p.steps.at(-1)!.text, p.key).toMatch(/https:\/\/www\.\{root\}|www\.\{root\}/)
            if (p.key !== 'other') expect(p.sources.length, p.key).toBeGreaterThan(0)
            for (const s of [...p.steps.map(x => x.text), ...p.notes]) expect(s, p.key).not.toMatch(/!/)
        }
    })
    it('moves Netlify DNS back to the registrar with the email records, before the nameservers change', () => {
        const n = findDnsProvider('netlify')
        const all = [...n.steps.map(s => s.text), ...n.notes].join(' ')
        expect(all).toMatch(/MX/)
        expect(all).toMatch(/nameservers/)
        expect(n.notes.join(' ')).toMatch(/before changing the nameservers/)
    })
    it('points a Hostinger bare domain at Slate (its redirects refuse www of the same domain) and keeps both connected', () => {
        const h = findDnsProvider('hostinger')
        expect(h.keepRoot).toBe(true)
        expect(h.steps.map(s => s.text).join(' ')).toMatch(/name @/)
        expect(h.steps.map(s => s.text).join(' ')).not.toMatch(/Redirects in hPanel/)
        expect(finishSteps('connelly.co.uk', true).join(' ')).not.toMatch(/Disconnect/)
        expect(finishSteps('connelly.co.uk').join(' ')).toMatch(/Disconnect/)
    })
})
