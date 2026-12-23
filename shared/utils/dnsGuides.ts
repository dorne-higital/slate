/**
 * Step-by-step guides for connecting a domain at the big registrars, shown on a site's Domains page and as public
 * guides on slatecms.co.uk/guides (one source, so they can't drift apart).
 *
 * The route is the same everywhere: www is a CNAME to Slate, a TXT record proves ownership, and the provider's own
 * forwarding sends the bare domain to https://www. (Cloudflare for SaaS can't take a bare domain pointed at it by an
 * ALIAS/ANAME, which is why Slate's own bought domains work this way too: see server/utils/domainZones.ts.)
 *
 * Each provider's steps were checked against its own help pages on the date in CHECKED. Steps use {root} (the bare
 * domain) and {target} (Slate's CNAME target); `records` says which of the site's records to show in that step.
 */
export type DnsProviderKey = 'godaddy' | '123reg' | 'ionos' | 'namecheap' | 'hostinger' | 'squarespace' | 'cloudflare' | 'netlify' | 'other'
export interface DnsStep { text: string, records?: 'cname' | 'txt' }
export interface DnsProvider {
    key: DnsProviderKey
    name: string
    /** Parts of nameserver hostnames that mean this provider runs the domain's DNS */
    nameservers: string[]
    /** For providers on shared nameservers (Netlify uses NS1's): a part of the zone's SOA record that names them */
    soa?: string
    steps: DnsStep[]
    /** Extra things to know at this provider, shown under the steps */
    notes: string[]
    /** The provider's own help pages these steps came from */
    sources: string[]
    /** The provider can't forward {root} to its own www, so {root} points at Slate too and both stay connected */
    keepRoot?: boolean
}

export const DNS_GUIDES_CHECKED = '23 December 2026'

/** Which provider runs a domain's DNS, from its nameservers and SOA record (null when it's none we have a guide for) */
export function providerFromNameservers(nameservers: string[], soa = ''): DnsProviderKey | null {
    const ns = nameservers.map(n => n.toLowerCase().replace(/\.$/, ''))
    const soaLower = soa.toLowerCase()
    for (const p of DNS_PROVIDERS) {
        if (p.soa) {
            if (soaLower.includes(p.soa)) return p.key
            continue
        }
        if (p.nameservers.some(part => ns.some(n => n === part || n.endsWith(`.${part}`)))) return p.key
    }
    return null
}

export function findDnsProvider(key: unknown): DnsProvider {
    return DNS_PROVIDERS.find(p => p.key === key) ?? DNS_PROVIDERS.find(p => p.key === 'other')!
}

/** Fill in a step's {root} and {target} */
export function fillDnsStep(text: string, root: string, target: string) {
    return text.replaceAll('{root}', root).replaceAll('{target}', target)
}

/** The steps every guide ends with, back in Slate */
export function finishSteps(root: string, keepRoot = false): string[] {
    if (keepRoot) return [`Leave both ${root} and www.${root} connected on this Domains page. Slate sends visitors from one to the other: select Make main next to the one you want people to see.`]
    return [
        `Back on this Domains page, select Make main next to www.${root}.`,
        `Then select Disconnect next to ${root} (without www). Your provider now sends it to www, so Slate doesn’t need it.`
    ]
}

const keepEmail = 'Leave any MX records (and any TXT records that mention spf or other email services) as they are, so your email keeps working.'

// Keep this array last in the file: Nuxt's auto-import scanner misses exports that follow an array literal
export const DNS_PROVIDERS: DnsProvider[] = [
    {
        key: 'godaddy',
        name: 'GoDaddy',
        nameservers: ['domaincontrol.com'],
        steps: [
            { text: 'Sign in to GoDaddy, open your Domain Portfolio and select {root}. Open the DNS tab.' },
            { text: 'GoDaddy adds a CNAME record called www that points to @. Select its edit (pencil) button, change the value to {target} and save. If there isn’t one, select Add New Record, choose CNAME, type www as the name and {target} as the value.', records: 'cname' },
            { text: 'Select Add New Record, choose TXT, and copy in the name and value below. Save.', records: 'txt' },
            { text: 'Still under DNS, open Forwarding. Next to Domain, select Add forwarding. Choose https://, type www.{root}, choose Permanent (301) and save.' }
        ],
        notes: [keepEmail, 'GoDaddy changes the @ records itself when you add forwarding, so you don’t need to touch them.'],
        sources: ['https://www.godaddy.com/help/edit-a-cname-record-19237', 'https://www.godaddy.com/help/add-a-cname-record-19236', 'https://www.godaddy.com/help/forward-my-godaddy-domain-12123']
    },
    {
        key: '123reg',
        name: '123-reg',
        nameservers: ['123-reg.co.uk'],
        steps: [
            { text: 'Sign in to 123-reg, go to your list of domains and select {root}. Open Manage DNS.' },
            { text: 'If there’s already a record with the hostname www (from an old website), delete it. Then select Add new record: type CNAME, hostname www, value {target}. If 123-reg asks for a full stop at the end, type {target}. (with the dot).', records: 'cname' },
            { text: 'Select Add new record again, choose TXT, and copy in the name and value below.', records: 'txt' },
            { text: 'Go back to {root} in your domain list and choose Forward (it may be under More). Pick Permanent (301) and enter https://www.{root}.' }
        ],
        notes: [keepEmail, '123-reg doesn’t allow a CNAME for @, which is why the bare domain is forwarded instead.'],
        sources: ['https://www.123-reg.co.uk/support/domains/how-do-i-set-up-a-cname-record-on-my-domain-name/', 'https://www.123-reg.co.uk/support/domains/how-do-i-set-up-a-txt-record-on-my-domain-name/', 'https://www.123-reg.co.uk/support/domains/how-do-i-add-301-permanent-web-forwarding/']
    },
    {
        key: 'ionos',
        name: 'IONOS',
        nameservers: ['ui-dns.com', 'ui-dns.de', 'ui-dns.org', 'ui-dns.biz'],
        steps: [
            { text: 'Sign in to IONOS and open Domains & SSL. Next to {root}, select the gear icon, then Manage Subdomains. Next to www.{root}, select the gear icon, then DNS.' },
            { text: 'Delete any A or CNAME record already there for www. Select Add record, choose CNAME, and point it to {target} (no https:// and no full stop at the end).', records: 'cname' },
            { text: 'Go back to Domains & SSL, select the gear icon next to {root}, then DNS. Select Add record, choose TXT, and copy in the name and value below.', records: 'txt' },
            { text: 'Select {root}, then on its Details tab choose Adjust destination, then Domain forwarding. Enter https://www.{root} and choose HTTP redirect. Leave the option to include www unticked, or it will undo step 2.' }
        ],
        notes: [keepEmail],
        sources: ['https://www.ionos.co.uk/help/domains/configuring-cname-records-for-subdomains/configuring-a-cname-record-for-a-subdomain/', 'https://www.ionos.co.uk/help/domains/forwarding-a-domain/forwarding-a-domain-to-a-different-domain/']
    },
    {
        key: 'namecheap',
        name: 'Namecheap',
        nameservers: ['registrar-servers.com'],
        steps: [
            { text: 'Sign in to Namecheap, open Domain List and select Manage next to {root}. Open the Advanced DNS tab.' },
            { text: 'Under Host records, remove any record with the host www, and any A, CNAME, ALIAS or URL redirect record with the host @ from an old website. Then select Add new record: CNAME, host www, value {target}.', records: 'cname' },
            { text: 'Select Add new record again, choose TXT, and copy in the host and value below. Namecheap adds {root} to the host itself, so type it exactly as shown.', records: 'txt' },
            { text: 'Select Add new record once more and choose URL Redirect Record: host @, value https://www.{root}, and choose Permanent (301). Save each record with the tick.' }
        ],
        notes: [keepEmail],
        sources: ['https://www.namecheap.com/support/knowledgebase/article.aspx/9646/2237/how-to-create-a-cname-record-for-your-domain/', 'https://www.namecheap.com/support/knowledgebase/article.aspx/385/2237/how-to-set-up-a-url-redirect-for-a-domain/']
    },
    {
        key: 'hostinger',
        name: 'Hostinger',
        nameservers: ['dns-parking.com', 'hostinger.com'],
        steps: [
            { text: 'Sign in to Hostinger’s hPanel, open Domains, choose {root}, then DNS / Nameservers (the DNS zone editor).' },
            { text: 'Delete any A, CNAME or ALIAS record called www or @ (from an old website). If Hostinger’s CDN is on for this domain, turn it off first. Then add the CNAME records below: name www, and name @ for {root} itself, both with the target {target}. Hostinger saves the @ one as an ALIAS record, which is right.', records: 'cname' },
            { text: 'Add the TXT records below the same way, copying in each name and value.', records: 'txt' }
        ],
        notes: [keepEmail, 'Hostinger’s Redirects can’t send {root} to its own www address, so Slate does that instead once both are connected.'],
        keepRoot: true,
        sources: ['https://www.hostinger.com/support/4738777-how-to-manage-cname-records-at-hostinger/', 'https://www.hostinger.com/support/1583249-how-to-manage-dns-records-at-hostinger/', 'https://docs.hostinger.com/websites/redirects']
    },
    {
        key: 'squarespace',
        name: 'Squarespace (and old Google Domains)',
        nameservers: ['squarespacedns.com', 'googledomains.com'],
        steps: [
            { text: 'Sign in to Squarespace, open your Domains dashboard and select {root}. Open DNS, then DNS Settings.' },
            { text: 'If there’s a Squarespace Defaults preset, delete it (your domain can’t point anywhere else while it’s there; email presets can stay). Under Custom records, add a record: type CNAME, name www, data {target}.', records: 'cname' },
            { text: 'Add another custom record: type TXT, and copy in the name and data below.', records: 'txt' },
            { text: 'Open the domain’s Website section and add a Domain forwarding rule: subdomain @, destination www.{root}, and choose 301 (permanent).' }
        ],
        notes: [keepEmail, 'Squarespace may ask for your password again before it saves DNS changes.'],
        sources: ['https://support.squarespace.com/hc/en-us/articles/31119879125645-DNS-records-for-web-hosting', 'https://support.squarespace.com/hc/en-us/articles/214767107-Forwarding-a-domain']
    },
    {
        key: 'cloudflare',
        name: 'Cloudflare',
        nameservers: ['ns.cloudflare.com'],
        steps: [
            { text: 'Sign in to Cloudflare, choose {root} and open DNS, then Records.' },
            { text: 'Delete any record named www. Select Add record: type CNAME, name www, target {target}, and switch Proxy status off (DNS only, a grey cloud).', records: 'cname' },
            { text: 'Select Add record again, choose TXT, and copy in the name and content below.', records: 'txt' },
            { text: 'If there’s no record for {root} (@) any more, add one so Cloudflare can redirect it: type A, name @, IPv4 address 192.0.2.1, proxied (orange cloud). Then open Rules and create a redirect rule that sends {root} to https://www.{root} with a 301 (Cloudflare has a ready-made “Redirect from root to WWW” template).' }
        ],
        notes: [keepEmail, 'The www record must stay DNS only (grey cloud), or Slate can’t set up its secure certificate.'],
        sources: ['https://developers.cloudflare.com/dns/manage-dns-records/how-to/create-subdomain/', 'https://developers.cloudflare.com/rules/url-forwarding/examples/redirect-root-to-www/']
    },
    {
        key: 'netlify',
        name: 'Netlify DNS',
        nameservers: [],
        soa: 'netlify',
        steps: [
            { text: 'Netlify can only point {root} itself at a Netlify site, and only keeps a domain’s records while a Netlify site uses it, so the DNS moves back to where you bought the domain. Sign in to Netlify, open Domains in the top menu, select {root} and take a screenshot of every record under DNS records.' },
            { text: 'Sign in to the company you bought {root} from (the one that sends the renewal emails) and open its DNS settings. Add every record from your screenshot except the NETLIFY and NS ones, typed exactly as they are. Then add the CNAME record below: name www, target {target}.', records: 'cname' },
            { text: 'Add the TXT records below the same way.', records: 'txt' },
            { text: 'Still there, set {root}’s nameservers back to that company’s own (often called default nameservers). Then forward {root} to https://www.{root} as a permanent (301) redirect. If you bought it from Hostinger, which can’t forward a domain to its own www, change the nameservers, then choose Hostinger in the list at the top of this guide for the rest.' }
        ],
        notes: [
            'Copy the email records across before changing the nameservers, so email keeps working: MX records, and any TXT or CNAME records that mention spf, dkim, domainkey or dmarc.',
            'Leave the old Netlify site as it is until Slate shows the domain as live. You can delete it afterwards.'
        ],
        sources: ['https://docs.netlify.com/manage/domains/configure-domains/dns-records/', 'https://docs.netlify.com/manage/domains/manage-domains/manage-dns-records/']
    },
    {
        key: 'other',
        name: 'Somewhere else',
        nameservers: [],
        steps: [
            { text: 'Sign in to the company that runs {root}’s DNS (usually where you bought it) and find its DNS settings. They may be called DNS, Manage DNS, DNS zone or Advanced DNS.' },
            { text: 'Delete any record already called www (from an old website). Add a record: type CNAME, name (or host) www, value (or target) {target}.', records: 'cname' },
            { text: 'Add another record: type TXT, and copy in the name and value below.', records: 'txt' },
            { text: 'Find the domain’s forwarding or redirect setting and send {root} to https://www.{root}. If it asks, choose permanent (301).' }
        ],
        notes: [keepEmail, 'Most providers add {root} to the name for you, so type the name exactly as shown. If yours wants the full name, add .{root} to the end.'],
        sources: []
    }
]
