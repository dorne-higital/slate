/**
 * Where a site is, for the admin site list: one tag, the most important first.
 *  live        online on its own domain (green)
 *  connecting  a domain is added but not working yet (amber)
 *  staging     online on its free slatecms.co.uk address only (amber)
 *  paused      no plan (trial or subscription ended), so visitors can't see it (red)
 *  offline     switched off on purpose (red)
 *  guides      Slate's own guides site, kept offline (purple)
 *  demo        one of the demo sites on slatecms.co.uk's front page (purple)
 *  deleted     (grey)
 */
export type SiteStage = 'deleted' | 'guides' | 'offline' | 'paused' | 'demo' | 'live' | 'connecting' | 'staging'

export function siteStage(s: { deleted: boolean, guides: boolean, offline: boolean, billing: BillingStatus, domainLive: boolean, domainPending: boolean, demo?: boolean }): SiteStage {
    if (s.deleted) return 'deleted'
    if (s.guides) return 'guides'
    if (s.offline) return 'offline'
    if (s.billing === 'expired') return 'paused'
    if (s.demo) return 'demo'
    if (s.domainLive) return 'live'
    if (s.domainPending) return 'connecting'
    return 'staging'
}

export const SITE_STAGE_LABELS: Record<SiteStage, { label: string, tone: 'green' | 'amber' | 'red' | 'purple' | 'grey', help: string }> = {
    live: { label: 'Live', tone: 'green', help: 'Online on its own domain' },
    connecting: { label: 'Domain connecting', tone: 'amber', help: 'A domain is added but isn’t working yet' },
    staging: { label: 'Staging', tone: 'amber', help: 'Online on its free slatecms.co.uk address only' },
    paused: { label: 'Paused: no plan', tone: 'red', help: 'The trial or plan ended, so visitors can’t see it' },
    offline: { label: 'Offline', tone: 'red', help: 'Switched off on purpose' },
    demo: { label: 'Demo', tone: 'purple', help: 'A demo site on slatecms.co.uk’s front page' },
    guides: { label: 'Guides', tone: 'purple', help: 'Slate’s own guides site: it powers slatecms.co.uk/guides, so keep it offline' },
    deleted: { label: 'Deleted', tone: 'grey', help: 'Kept for 30 days, then removed' }
}
