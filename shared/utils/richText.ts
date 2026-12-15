// Formatted text in block fields and blog posts: a small, safe Markdown-like format, stored as plain text.
//   paragraphs on blank lines (a single line break stays a line break), "## " and "### " headings,
//   "- " and "1. " lists, **bold**, *italic*, ==highlight==, [link words](/address), and \* to type a character as itself.
//   A highlight only shows when the site's theme has the highlighter on (see shared/utils/markText).
// Old plain text reads the same as before. Pages render the parsed pieces as text (never as HTML), and links go
// through safeUrl, so nothing typed can run a script. The editor (RichEditor) converts to and from Tiptap's
// document shape with richToDoc and docToRich.
import { safeUrl } from './blockTypes'
import { findMarkClose } from './markText'

export type RichInline =
    | { t: 'text', v: string }
    | { t: 'br' }
    | { t: 'b', c: RichInline[] }
    | { t: 'i', c: RichInline[] }
    | { t: 'mark', c: RichInline[] }
    | { t: 'a', href: string, c: RichInline[] }

export type RichList = { kind: 'ul' | 'ol', items: RichInline[][] }
export type RichBlock =
    | { kind: 'p', c: RichInline[] }
    | { kind: 'h', level: 2 | 3, c: RichInline[] }
    | RichList

const HEADING = /^(#{1,3})\s+(.*)$/
const BULLET = /^[-*]\s+(.*)$/
const NUMBER = /^\d+[.)]\s+(.*)$/
const ESCAPABLE = '\\*[]#-.()_='

/** Adds text to a list of pieces, joining it to the text before */
function pushText(out: RichInline[], v: string) {
    if (!v) return
    const last = out[out.length - 1]
    if (last?.t === 'text') last.v += v
    else out.push({ t: 'text', v })
}

/** Where a run of stars starting at i ends */
function starRun(s: string, i: number) {
    let j = i
    while (s[j] === '*') j++
    return j
}

/**
 * Finds the closing marker for bold (2) or italic (1) that opened just before `from`.
 * In a run like "***", italic closes on the first star and bold on the last two.
 */
function findCloser(s: string, from: number, size: 1 | 2): number {
    for (let j = from; j < s.length; j++) {
        if (s[j] === '\\') {
            j++
            continue
        }
        if (s[j] !== '*') continue
        const end = starRun(s, j)
        if (end - j >= size && j > from && !/\s/.test(s[j - 1]!)) return size === 2 ? end - 2 : j
        j = end - 1
    }
    return -1
}

/** Where the "]" matching the "[" at i is, skipping escaped and nested brackets */
function closeBracket(s: string, i: number): number {
    let depth = 0
    for (let j = i; j < s.length; j++) {
        if (s[j] === '\\') {
            j++
            continue
        }
        if (s[j] === '[') depth++
        if (s[j] === ']' && --depth === 0) return j
    }
    return -1
}

function parseInline(s: string): RichInline[] {
    const out: RichInline[] = []
    let i = 0
    while (i < s.length) {
        const ch = s[i]!
        if (ch === '\\' && i + 1 < s.length && ESCAPABLE.includes(s[i + 1]!)) {
            pushText(out, s[i + 1]!)
            i += 2
            continue
        }
        if (ch === '\n') {
            out.push({ t: 'br' })
            i++
            continue
        }
        if (ch === '*') {
            const run = starRun(s, i) - i
            const size = run >= 2 ? 2 : 1
            const open = i + size
            if (open < s.length && !/\s/.test(s[open]!)) {
                const close = findCloser(s, open, size)
                if (close > open) {
                    const c = parseInline(s.slice(open, close))
                    out.push(size === 2 ? { t: 'b', c } : { t: 'i', c })
                    i = close + size
                    continue
                }
            }
            pushText(out, '*'.repeat(run))
            i += run
            continue
        }
        if (ch === '=' && s[i + 1] === '=') {
            const close = findMarkClose(s, i + 2)
            if (close > 0) {
                out.push({ t: 'mark', c: parseInline(s.slice(i + 2, close)) })
                i = close + 2
                continue
            }
        }
        if (ch === '[') {
            const end = closeBracket(s, i)
            const m = end > 0 ? /^\(((?:[^\s()]|\([^\s()]*\))*)\)/.exec(s.slice(end + 1)) : null
            if (m) {
                const inner = parseInline(s.slice(i + 1, end))
                const href = safeUrl(m[1]!)
                if (href) out.push({ t: 'a', href, c: inner })
                else for (const part of inner) part.t === 'text' ? pushText(out, part.v) : out.push(part)
                i = end + 1 + m[0].length
                continue
            }
        }
        pushText(out, ch)
        i++
    }
    return out
}

/**
 * Text into paragraphs, headings and lists. With `full` false (short descriptions, quotes), only paragraphs:
 * a "## " line stays as typed.
 */
export function parseRich(text: string | null | undefined, full = true): RichBlock[] {
    const blocks: RichBlock[] = []
    for (const chunk of (text ?? '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/)) {
        const lines = chunk.split('\n').map(l => l.trimEnd())
        let para: string[] = []
        let list = null as RichList | null
        const flushPara = () => {
            const joined = para.join('\n').trim()
            if (joined) blocks.push({ kind: 'p', c: parseInline(joined) })
            para = []
        }
        for (const line of lines) {
            const trimmed = line.trim()
            if (!full) {
                para.push(line)
                continue
            }
            const h = HEADING.exec(trimmed)
            const ul = BULLET.exec(trimmed)
            const ol = ul ? null : NUMBER.exec(trimmed)
            if (h) {
                flushPara()
                list = null
                blocks.push({ kind: 'h', level: h[1]!.length === 3 ? 3 : 2, c: parseInline(h[2]!.trim()) })
            } else if (ul || ol) {
                flushPara()
                const kind = ul ? 'ul' : 'ol'
                const item = parseInline((ul ?? ol)![1]!.trim())
                if (list?.kind === kind) {
                    list.items.push(item)
                } else {
                    list = { kind, items: [item] }
                    blocks.push(list)
                }
            } else {
                list = null
                para.push(line)
            }
        }
        flushPara()
    }
    return blocks
}

/** Pieces of one paragraph as plain words */
export function inlinePlain(c: RichInline[]): string {
    return c.map(p => (p.t === 'text' ? p.v : p.t === 'br' ? ' ' : inlinePlain(p.c))).join('')
}

/** The words only, on one line: for search results, summaries and alt text */
export function richToPlain(text: string | null | undefined): string {
    return parseRich(text).map(b => ('items' in b ? b.items.map(inlinePlain).join(' ') : inlinePlain(b.c))).join(' ').replace(/\s+/g, ' ').trim()
}

// ── The editor's document shape (Tiptap / ProseMirror JSON) ──

type Mark = { type: string, attrs?: Record<string, unknown> }
export interface DocNode {
    type: string
    text?: string
    marks?: Mark[]
    attrs?: Record<string, unknown>
    content?: DocNode[]
}

function inlineToNodes(c: RichInline[], marks: Mark[] = []): DocNode[] {
    return c.flatMap((p): DocNode[] => {
        if (p.t === 'text') return [{ type: 'text', text: p.v, ...(marks.length ? { marks } : {}) }]
        if (p.t === 'br') return [{ type: 'hardBreak' }]
        const mark: Mark = p.t === 'a' ? { type: 'link', attrs: { href: p.href } } : { type: p.t === 'b' ? 'bold' : p.t === 'mark' ? 'highlight' : 'italic' }
        return inlineToNodes(p.c, [...marks, mark])
    })
}

const para = (c: RichInline[]): DocNode => ({ type: 'paragraph', ...(c.length ? { content: inlineToNodes(c) } : {}) })

/** Stored text into the editor's document */
export function richToDoc(text: string | null | undefined, full = true): DocNode {
    const content = parseRich(text, full).map((b): DocNode => {
        if (b.kind === 'h') return { type: 'heading', attrs: { level: b.level }, content: inlineToNodes(b.c) }
        if (b.kind === 'p') return para(b.c)
        return { type: b.kind === 'ul' ? 'bulletList' : 'orderedList', content: b.items.map(item => ({ type: 'listItem', content: [para(item)] })) }
    })
    return { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] }
}

// Marks always open in this order (link outside bold outside italic outside highlight), so they nest the same way every time
const MARK_ORDER = ['link', 'bold', 'italic', 'highlight'] as const
type MarkKey = string

function markKey(m: Mark): MarkKey | null {
    if (m.type === 'link') {
        const href = safeUrl(String(m.attrs?.href ?? ''))
        return href ? `link:${href}` : null
    }
    return m.type === 'bold' || m.type === 'italic' || m.type === 'highlight' ? m.type : null
}
const markRank = (k: MarkKey) => MARK_ORDER.indexOf(k.startsWith('link:') ? 'link' : k as 'bold' | 'italic' | 'highlight')
const openMark = (k: MarkKey) => (k.startsWith('link:') ? '[' : k === 'bold' ? '**' : k === 'highlight' ? '==' : '*')
const closeMark = (k: MarkKey) => (k.startsWith('link:') ? `](${k.slice(5).replace(/\(/g, '%28').replace(/\)/g, '%29')})` : k === 'bold' ? '**' : k === 'highlight' ? '==' : '*')
// Equals signs are only escaped where they could start or end a highlight: in pairs, or at either end of a piece
const escapeText = (s: string) => s.replace(/[\\*[\]]/g, m => `\\${m}`).replace(/=(?==)|(?<==)=|^=|=$/g, '\\=')

/** One paragraph's (or heading's, or list item's) pieces back into text */
function nodesToText(nodes: DocNode[] = []): string {
    let out = ''
    const open: MarkKey[] = []
    // Spaces at the end of a piece: inside the marks if the next piece carries on with them, else after they close
    let pending = ''
    const closeTo = (depth: number) => {
        while (open.length > depth) out += closeMark(open.pop()!)
        out += pending
        pending = ''
    }
    for (const n of nodes) {
        if (n.type === 'hardBreak') {
            closeTo(0)
            out += '\n'
            continue
        }
        if (n.type !== 'text' || !n.text) continue
        const want = (n.marks ?? []).map(markKey).filter((k): k is MarkKey => !!k).sort((a, b) => markRank(a) - markRank(b))
        // Spaces at either end go outside the marks: "** bold **" wouldn't read as bold
        const [, lead, core, trail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(n.text)!
        if (!core) {
            pending += lead!
            continue
        }
        let keep = 0
        while (keep < open.length && open[keep] === want[keep]) keep++
        closeTo(keep)
        out += lead
        for (const k of want.slice(keep)) {
            out += openMark(k)
            open.push(k)
        }
        out += escapeText(core!)
        pending = trail!
    }
    closeTo(0)
    return out
}

/** Stops a typed line reading as a heading or list: "\## ", "\- ", "1\. " */
const escapeLineStarts = (s: string) => s.split('\n').map(l => l.replace(/^(\s*)(#|-\s)/, '$1\\$2').replace(/^(\s*\d+)([.)]\s)/, '$1\\$2')).join('\n')

function listItems(list: DocNode): string[] {
    return (list.content ?? []).flatMap((item) => {
        const parts = item.content ?? []
        const words = parts.filter(p => p.type === 'paragraph').map(p => nodesToText(p.content).replace(/\n/g, ' ')).filter(Boolean).join(' ')
        // Lists inside a list item are flattened into the same list
        const nested = parts.filter(p => p.type === 'bulletList' || p.type === 'orderedList').flatMap(listItems)
        return [...(words ? [words] : []), ...nested]
    })
}

/** The editor's document back into stored text */
export function docToRich(doc: DocNode): string {
    const blocks: string[] = []
    for (const n of doc.content ?? []) {
        if (n.type === 'paragraph') {
            const text = nodesToText(n.content)
            if (text.trim()) blocks.push(escapeLineStarts(text))
        } else if (n.type === 'heading') {
            const text = nodesToText(n.content).replace(/\n/g, ' ').trim()
            if (text) blocks.push(`${Number(n.attrs?.level) >= 3 ? '###' : '##'} ${text}`)
        } else if (n.type === 'bulletList' || n.type === 'orderedList') {
            const items = listItems(n)
            if (items.length) blocks.push(items.map((t, i) => `${n.type === 'bulletList' ? '-' : `${i + 1}.`} ${t}`).join('\n'))
        }
    }
    return blocks.join('\n\n')
}
