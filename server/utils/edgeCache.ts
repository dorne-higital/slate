// The version stored client-site pages are kept under (see edgeCacheRules.ts). Bumping it clears every copy at once.
export const EDGE_VERSION_KEY = 'site-cache-version'

export async function bumpSiteCache() {
    await useStorage('state').setItem(EDGE_VERSION_KEY, String(Date.now())).catch(err => console.error('[cache] could not clear stored pages', err))
}
