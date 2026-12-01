import { describe, expect, it } from 'vitest'
import { cleanFormInput, FIELD_KINDS, FORM_FILES, validateSubmission } from '../../shared/utils/forms'

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
const form = cleanFormInput({ fields: [
    { id: 'name', label: 'Your name', kind: 'text', required: true },
    { id: 'pics', label: 'Photos', kind: 'files', required: false }
] })

describe('photo and file questions', () => {
    it('can be added to a form', () => {
        expect(FIELD_KINDS.map(k => k.kind)).toContain('files')
        expect(form.fields[1]!.kind).toBe('files')
    })
    it('allow up to 5 files of 10 MB each: photos and PDFs', () => {
        expect(FORM_FILES.max).toBe(5)
        expect(FORM_FILES.maxBytes).toBe(10 * 1024 * 1024)
        expect(FORM_FILES.types).toEqual(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'application/pdf'])
    })
    it('pass on the uploaded files and say how many in the reply', () => {
        const r = validateSubmission(form.fields ? form : form, { name: 'Jo', pics: [id(1), id(2)] })
        expect(r.ok).toBe(true)
        if (!r.ok) return
        expect(r.files).toEqual([id(1), id(2)])
        expect(r.data.Photos).toBe('2 files attached')
    })
    it('say “1 file” for one', () => {
        const r = validateSubmission(form, { name: 'Jo', pics: [id(1)] })
        expect(r.ok && r.data.Photos).toBe('1 file attached')
    })
    it('ignore anything that isn’t an upload id, repeats, and more than 5', () => {
        const r = validateSubmission(form, { name: 'Jo', pics: ['../../etc/passwd', id(1), id(1), id(2), id(3), id(4), id(5), id(6)] })
        expect(r.ok && r.files).toEqual([id(1), id(2), id(3), id(4), id(5)])
    })
    it('leave the answer out when nothing was attached', () => {
        const r = validateSubmission(form, { name: 'Jo' })
        expect(r.ok && r.files).toEqual([])
        expect(r.ok && 'Photos' in r.data).toBe(false)
    })
    it('can be required', () => {
        const strict = cleanFormInput({ fields: [{ id: 'pics', label: 'Photos', kind: 'files', required: true }] })
        const r = validateSubmission(strict, { pics: [] })
        expect(r.ok).toBe(false)
        expect(!r.ok && r.message).toBe('Please add at least one file to “Photos”.')
    })
})
