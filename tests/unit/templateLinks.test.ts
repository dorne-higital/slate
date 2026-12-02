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

function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((f) => {
        const p = join(dir, f)
        if (statSync(p).isDirectory()) return f === 'node_modules' || f.startsWith('.') ? [] : sourceFiles(p)
        return /\.(vue|ts)$/.test(p) && !p.endsWith('.generated.ts') ? [p] : []
    })
}

describe('strings', () => {
    it('never put ${…} inside plain quotes, where it shows as typed instead of the value', () => {
        const bad = ['app', 'shared', 'server'].flatMap(sourceFiles).flatMap(f => readFileSync(f, 'utf8').split('\n').map((l, i) => ({ f, i: i + 1, l })))
            // A plain-quoted string that starts after [ ( , : or = and contains ${ (and isn't itself inside `…`)
            .filter(({ l }) => [...l.matchAll(/[[(,:=]\s*'[^'`\n]*\$\{[^'`\n]*'/g)].some(m => l.slice(0, m.index).split('`').length % 2 === 1))
            .map(({ f, i }) => `${f}:${i}`)
        expect(bad).toEqual([])
    })
})
