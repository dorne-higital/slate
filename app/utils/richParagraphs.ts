/**
 * Text split into paragraphs, where a paragraph starting "## " is a small heading ("## Repairs").
 * A heading's own paragraph can carry text on the lines after it. Always plain text, never HTML.
 */
export function richParagraphs(text: unknown): { kind: 'h' | 'p', text: string }[] {
    return paragraphs(text).flatMap((p) => {
        if (!p.startsWith('## ')) return [{ kind: 'p' as const, text: p }]
        const [first = '', ...rest] = p.split('\n')
        const out: { kind: 'h' | 'p', text: string }[] = [{ kind: 'h', text: first.slice(3).trim() }]
        if (rest.join('\n').trim()) out.push({ kind: 'p', text: rest.join('\n').trim() })
        return out
    })
}
