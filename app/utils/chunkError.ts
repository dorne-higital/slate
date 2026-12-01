// The errors browsers give when a page from an older version asks for a file the latest deploy no longer has
const CHUNK_ERROR = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i

/** True when an error means "this page's files are from an older version": reloading fixes it */
export function isChunkError(e: unknown): boolean {
    const message = e && typeof e === 'object' && 'message' in e ? (e as { message: unknown }).message : null
    return typeof message === 'string' && CHUNK_ERROR.test(message)
}
