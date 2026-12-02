// Social networks as shown on a site: their names, brand colours, and the account name read from a profile link.

export const SOCIAL_INFO: Record<SocialNetwork, { name: string, colour: string, verb: string }> = {
    instagram: { name: 'Instagram', colour: 'linear-gradient(45deg, #feda75 0%, #fa7e1e 25%, #d62976 55%, #962fbf 80%, #4f5bd5 100%)', verb: 'Follow' },
    facebook: { name: 'Facebook', colour: '#1877f2', verb: 'Like' },
    tiktok: { name: 'TikTok', colour: '#111111', verb: 'Follow' },
    x: { name: 'X', colour: '#111111', verb: 'Follow' },
    youtube: { name: 'YouTube', colour: '#ff0000', verb: 'Subscribe' },
    linkedin: { name: 'LinkedIn', colour: '#0a66c2', verb: 'Follow' },
    pinterest: { name: 'Pinterest', colour: '#e60023', verb: 'Follow' },
    threads: { name: 'Threads', colour: '#111111', verb: 'Follow' }
}

/** The account name from a profile link, like "@forbeautys_sake", or '' when the link doesn't show one. */
export function socialHandle(network: SocialNetwork, url: string): string {
    let u: URL
    try {
        u = new URL(url)
    } catch {
        return ''
    }
    const parts = u.pathname.split('/').filter(Boolean)
    const first = parts[0] ?? ''
    const clean = (s: string) => (/^[\w.-]{2,60}$/.test(s) ? s : '')
    switch (network) {
        case 'tiktok':
        case 'youtube':
        case 'threads': {
            const at = first.startsWith('@') ? clean(first.slice(1)) : ''
            return at ? `@${at}` : ''
        }
        case 'instagram':
        case 'x':
        case 'pinterest': {
            const name = clean(first)
            return name && !['p', 'reel', 'explore', 'pin', 'i', 'intent'].includes(name) ? `@${name}` : ''
        }
        case 'facebook':
            return first === 'profile.php' || first === 'people' || first === 'groups' ? '' : clean(first)
        case 'linkedin':
            return ['company', 'in', 'school'].includes(first) ? clean(parts[1] ?? '') : ''
    }
    return ''
}
