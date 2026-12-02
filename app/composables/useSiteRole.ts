/**
 * Your role on a site, for showing or hiding buttons. A platform admin counts as owner on every site,
 * matching requireSiteAccess on the server (which is what actually decides).
 */
export function useSiteRole(siteId: string) {
    const { me } = useMe()
    return computed<SiteRole>(() => (me.value?.isPlatformAdmin ? 'owner' : me.value?.sites.find(s => s.id === siteId)?.role ?? 'viewer'))
}
