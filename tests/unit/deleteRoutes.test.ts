import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// On Cloudflare, Nitro drops the body of DELETE requests (it only keeps POST, PUT and PATCH bodies), so a
// DELETE route that reads one waits forever and the Worker is cancelled. Routes needing a confirmation use POST.
function files(dir: string): string[] {
    return readdirSync(dir).flatMap((f) => {
        const p = join(dir, f)
        return statSync(p).isDirectory() ? files(p) : [p]
    })
}

describe('delete routes', () => {
    it('never read a request body', () => {
        const bad = files('server/api').filter(f => f.endsWith('.delete.ts') && /readBody|readMultipartFormData|readRawBody/.test(readFileSync(f, 'utf8')))
        expect(bad).toEqual([])
    })
})
