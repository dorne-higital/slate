// After a deploy, a page opened from the older version can ask for files that are gone. Reload once to get the
// latest version instead of showing an error. reloadNuxtApp won't reload again within 10 seconds, so it can't loop.
export default defineNuxtPlugin((nuxtApp) => {
    const reload = () => reloadNuxtApp({ persistState: false, ttl: 10_000 })
    window.addEventListener('vite:preloadError', (event) => {
        event.preventDefault()
        reload()
    })
    nuxtApp.hook('app:chunkError', reload)
    nuxtApp.hook('app:error', (e) => {
        if (isChunkError(e)) reload()
    })
    nuxtApp.hook('vue:error', (e) => {
        if (isChunkError(e)) reload()
    })
})
