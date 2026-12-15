// Highlighted words in plain-text fields (headings, statements): ==like this==. "\=" types an equals sign as itself.
// Whether a highlight shows is up to the theme: with the highlighter off, CSS puts the "==" back (blocks.css .hl),
// so a site that never turns it on reads exactly as typed.

export interface MarkPiece {
    mark: boolean
    text: string
}

/** Where the "==" closing a highlight that opened before `from` is, or -1. The words inside can't start or end with a space. */
export function findMarkClose(s: string, from: number): number {
    if (from >= s.length || /\s/.test(s[from]!)) return -1
    for (let j = from + 1; j < s.length - 1; j++) {
        if (s[j] === '\\') {
            j++
            continue
        }
        if (s[j] === '=' && s[j + 1] === '=' && !/\s/.test(s[j - 1]!)) return j
    }
    return -1
}

export function splitMarks(text: string | null | undefined): MarkPiece[] {
    const s = text ?? ''
    const out: MarkPiece[] = []
    const push = (mark: boolean, t: string) => {
        if (!t) return
        const last = out[out.length - 1]
        if (last && last.mark === mark && !mark) last.text += t
        else out.push({ mark, text: t })
    }
    let i = 0
    while (i < s.length) {
        if (s[i] === '\\' && s[i + 1] === '=') {
            push(false, '=')
            i += 2
            continue
        }
        if (s[i] === '=' && s[i + 1] === '=') {
            const close = findMarkClose(s, i + 2)
            if (close > 0) {
                push(true, s.slice(i + 2, close).replace(/\\=/g, '='))
                i = close + 2
                continue
            }
        }
        push(false, s[i]!)
        i++
    }
    return out
}

/** A label that starts with a number ("01 What I do"): code-style labels show it as "[ 01 ] — What I do" */
export function splitEyebrow(text: string | null | undefined): { num: string, rest: string } | null {
    const m = /^(\d{1,3})\s+(\S.*)$/.exec(text ?? '')
    return m ? { num: m[1]!, rest: m[2]! } : null
}
