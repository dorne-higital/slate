import { describe, expect, it } from 'vitest'
import { docToRich, parseRich, richToDoc, richToPlain } from '../../shared/utils/richText'

const t = (v: string) => ({ t: 'text', v })

describe('parseRich', () => {
    it('reads old plain text the same as before: paragraphs on blank lines, line breaks kept', () => {
        expect(parseRich('First line\nsecond line\n\nNext paragraph')).toEqual([
            { kind: 'p', c: [t('First line'), { t: 'br' }, t('second line')] },
            { kind: 'p', c: [t('Next paragraph')] }
        ])
    })
    it('reads the old "## " small headings', () => {
        expect(parseRich('## Repairs\n\nWe fix things')).toEqual([
            { kind: 'h', level: 2, c: [t('Repairs')] },
            { kind: 'p', c: [t('We fix things')] }
        ])
        expect(parseRich('### Smaller')[0]).toEqual({ kind: 'h', level: 3, c: [t('Smaller')] })
    })
    it('reads a heading with its paragraph straight underneath', () => {
        expect(parseRich('## Domestic\nChairs and sofas')).toEqual([
            { kind: 'h', level: 2, c: [t('Domestic')] },
            { kind: 'p', c: [t('Chairs and sofas')] }
        ])
    })
    it('reads bullet and numbered lists', () => {
        expect(parseRich('- One\n- Two\n\n1. First\n2. Second')).toEqual([
            { kind: 'ul', items: [[t('One')], [t('Two')]] },
            { kind: 'ol', items: [[t('First')], [t('Second')]] }
        ])
    })
    it('reads bold, italics and links, nested', () => {
        expect(parseRich('A **bold *and italic*** [link](/contact) end')[0]).toEqual({
            kind: 'p',
            c: [t('A '), { t: 'b', c: [t('bold '), { t: 'i', c: [t('and italic')] }] }, t(' '), { t: 'a', href: '/contact', c: [t('link')] }, t(' end')]
        })
    })
    it('leaves stray stars and brackets as they are', () => {
        expect(parseRich('5 * 3 = 15, [not a link] and **open')[0]).toEqual({ kind: 'p', c: [t('5 * 3 = 15, [not a link] and **open')] })
    })
    it('drops unsafe links but keeps their words', () => {
        expect(parseRich('[click](javascript:alert(1))')[0]).toEqual({ kind: 'p', c: [t('click')] })
    })
    it('reads backslash-escaped characters as themselves', () => {
        expect(parseRich('\\## not a heading \\*stars\\*')[0]).toEqual({ kind: 'p', c: [t('## not a heading *stars*')] })
    })
    it('keeps headings and lists as plain paragraphs when only basic formatting is allowed', () => {
        expect(parseRich('## Title\n- item', false)).toEqual([{ kind: 'p', c: [t('## Title'), { t: 'br' }, t('- item')] }])
    })
    it('is empty for empty text', () => {
        expect(parseRich('')).toEqual([])
        expect(parseRich(undefined)).toEqual([])
    })
})

describe('richToPlain', () => {
    it('gives the words without any formatting marks', () => {
        expect(richToPlain('## Hi\n\nSome **bold** and [a link](/x)\n\n- one\n- two')).toBe('Hi Some bold and a link one two')
    })
})

describe('editor round trip', () => {
    const cases = [
        'Plain paragraph',
        'Line one\nline two\n\nSecond paragraph',
        '## Heading\n\nText with **bold**, *italic* and [a link](https://example.com)',
        '### Small heading\n\n- One\n- **Two**\n\n1. First\n2. Second',
        'Bold **with *italic inside*** done',
        '\\## not a heading, 5 \\* 3, \\[brackets\\]'
    ]
    for (const text of cases) {
        it(`keeps "${text.slice(0, 30)}" the same through the editor`, () => {
            expect(docToRich(richToDoc(text))).toBe(text)
        })
    }
    it('moves spaces outside bold so it still reads as bold', () => {
        const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }, { type: 'text', text: ' bold ', marks: [{ type: 'bold' }] }, { type: 'text', text: 'b' }] }] }
        expect(docToRich(doc)).toBe('a **bold** b')
    })
    it('escapes typed characters that would otherwise become formatting', () => {
        const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '## 2 * 3 [x]' }] }] }
        expect(docToRich(doc)).toBe('\\## 2 \\* 3 \\[x\\]')
        expect(parseRich(docToRich(doc))[0]).toEqual({ kind: 'p', c: [t('## 2 * 3 [x]')] })
    })
    it('drops unsafe links typed into the editor', () => {
        const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }] }] }
        expect(docToRich(doc)).toBe('x')
    })
    it('gives an empty string for an empty editor', () => {
        expect(docToRich({ type: 'doc', content: [{ type: 'paragraph' }] })).toBe('')
    })
})
