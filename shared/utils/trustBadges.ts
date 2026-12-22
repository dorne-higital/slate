// The "Trusted by" block: review sites and trade schemes a business belongs to. Each badge links to the
// business's own profile there. No scores are typed in, so a badge can't go out of date or be made up.

export interface TrustService {
    key: string
    name: string
    /** Short mark for the badge tile */
    mark: string
    /** What the link does */
    action: string
    /** Where to find the profile link, for the editor */
    where: string
}

export const TRUST_SERVICES: TrustService[] = [
    { key: 'checkatrade', name: 'Checkatrade', mark: 'C', action: 'Read our reviews', where: 'Your profile page on checkatrade.com' },
    { key: 'trustatrader', name: 'TrustATrader', mark: 'TT', action: 'Read our reviews', where: 'Your profile page on trustatrader.com' },
    { key: 'trustpilot', name: 'Trustpilot', mark: 'TP', action: 'Read our reviews', where: 'Your page on trustpilot.com (uk.trustpilot.com/review/your-site)' },
    { key: 'google', name: 'Google reviews', mark: 'G', action: 'Read our reviews', where: 'In Google Maps, open your business, then Share › Copy link' },
    { key: 'which', name: 'Which? Trusted Traders', mark: 'W?', action: 'See our listing', where: 'Your listing on trustedtraders.which.co.uk' },
    { key: 'ratedpeople', name: 'Rated People', mark: 'RP', action: 'Read our reviews', where: 'Your profile page on ratedpeople.com' },
    { key: 'mybuilder', name: 'MyBuilder', mark: 'MB', action: 'Read our reviews', where: 'Your profile page on mybuilder.com' },
    { key: 'gassafe', name: 'Gas Safe Register', mark: 'GS', action: 'Check our registration', where: 'The Gas Safe Register check page (gassaferegister.co.uk); put your registration number in the note' },
    { key: 'niceic', name: 'NICEIC', mark: 'N', action: 'Check our registration', where: 'Your entry in NICEIC’s Find a contractor search' },
    { key: 'napit', name: 'NAPIT', mark: 'NP', action: 'Check our registration', where: 'Your entry in NAPIT’s Find an installer search' },
    { key: 'fmb', name: 'Federation of Master Builders', mark: 'FMB', action: 'See our listing', where: 'Your entry in the FMB’s Find a builder search' },
    { key: 'trustmark', name: 'TrustMark', mark: 'TM', action: 'See our listing', where: 'Your entry in TrustMark’s Find a tradesperson search' },
    { key: 'other', name: 'Another scheme', mark: '✓', action: 'See more', where: 'Any page showing your membership' }
]

export const findTrustService = (key: string | undefined) => TRUST_SERVICES.find(s => s.key === key) ?? TRUST_SERVICES[0]!
