import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// resolveComponent() inside a template renders a dead <nuxtlink> tag instead of a link: resolve it in <script setup>
function vueFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((f) => {
        const p = join(dir, f)
        return statSync(p).isDirectory() ? vueFiles(p) : p.endsWith('.vue') ? [p] : []
    })
}

describe('component templates', () => {
    it('never call resolveComponent() inside the template', () => {
        const bad = vueFiles('app').filter((f) => {
            const template = /<template>([\s\S]*)<\/template>/.exec(readFileSync(f, 'utf8'))?.[1] ?? ''
            return template.includes('resolveComponent(')
        })
        expect(bad).toEqual([])
    })
})
