import { describe, expect, it } from 'vitest'
import { splitEyebrow, splitMarks } from '../../shared/utils/markText'
import { docToRich, parseRich, richToDoc, richToPlain } from '../../shared/utils/richText'

describe('highlighted words in headings', () => {
    it('splits ==words== into highlighted pieces', () => {
        expect(splitMarks('Websites that ==just work==.')).toEqual([{ mark: false, text: 'Websites that ' }, { mark: true, text: 'just work' }, { mark: false, text: '.' }])
        expect(splitMarks('==Dan== and ==more==')).toEqual([{ mark: true, text: 'Dan' }, { mark: false, text: ' and ' }, { mark: true, text: 'more' }])
    })
    it('leaves text without a pair alone', () => {
        expect(splitMarks('a == b')).toEqual([{ mark: false, text: 'a == b' }])
        expect(splitMarks('')).toEqual([])
        expect(splitMarks('Plain heading')).toEqual([{ mark: false, text: 'Plain heading' }])
    })
    it('types an equals sign as itself after a backslash', () => {
        expect(splitMarks('\\=\\=x\\=\\=')).toEqual([{ mark: false, text: '==x==' }])
    })
})

describe('code-style labels', () => {
    it('splits a leading number from the label', () => {
        expect(splitEyebrow('01 What I do')).toEqual({ num: '01', rest: 'What I do' })
        expect(splitEyebrow('24 hour call-out')).toEqual({ num: '24', rest: 'hour call-out' })
        expect(splitEyebrow('Recent work')).toBeNull()
        expect(splitEyebrow('2024')).toBeNull()
    })
})

describe('highlighted words in rich text', () => {
    it('reads ==words== as a highlight', () => {
        const [p] = parseRich('I build sites that are ==built to last==, really')
        expect(p).toEqual({ kind: 'p', c: [{ t: 'text', v: 'I build sites that are ' }, { t: 'mark', c: [{ t: 'text', v: 'built to last' }] }, { t: 'text', v: ', really' }] })
    })
    it('round-trips through the editor', () => {
        for (const s of ['Built to ==last==, really', 'a \\=\\= b', '**Bold ==and marked==**', 'Plain = sign', 'x\\===y==']) expect(docToRich(richToDoc(s))).toBe(s)
    })
    it('reads the same as before for text with a lone pair of equals signs', () => {
        expect(richToPlain('a == b')).toBe('a == b')
        expect(richToPlain('==x==')).toBe('x')
    })
})
