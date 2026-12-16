// Helpers for the review blocks (Review wall, Review spotlight)

/** "Label: value" lines, like "Project: New website". A line without a colon is a value with no label */
export function detailLines(text: string | null | undefined, max = 6): { label: string, value: string }[] {
    return (text ?? '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, max).map((l) => {
        const at = l.indexOf(':')
        return at > 0 ? { label: l.slice(0, at).trim(), value: l.slice(at + 1).trim() } : { label: '', value: l }
    }).filter(d => d.value)
}

/** The groups reviews are filed under, in the order they first appear, with how many each has (case and spaces ignored) */
export function reviewGroups(items: { group?: string | null }[]): { key: string, label: string, count: number }[] {
    const out: { key: string, label: string, count: number }[] = []
    for (const item of items) {
        const label = (item.group ?? '').trim()
        if (!label) continue
        const key = label.toLowerCase().replace(/\s+/g, ' ')
        const seen = out.find(g => g.key === key)
        if (seen) seen.count++
        else out.push({ key, label, count: 1 })
    }
    return out
}
