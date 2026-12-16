/** 'step' isn't a question: it splits the form into steps, and its label is the next step's title */
export type FormFieldKind = 'text' | 'email' | 'phone' | 'textarea' | 'select' | 'files' | 'date' | 'step'

export interface FormField {
    id: string
    label: string
    kind: FormFieldKind
    required: boolean
    /** Choices for a select field */
    options?: string[]
    /** A date question that also asks for an end date (stays and bookings over several days) */
    range?: boolean
    /** How the question is asked when the form shows as a chat (empty = the label). {firstName} is the first short answer's first word. */
    chatQuestion?: string
}

export interface FormDefinition {
    id: string
    name: string
    fields: FormField[]
    submitLabel: string
    successMessage: string
}

export const FIELD_KINDS: { kind: FormFieldKind, name: string }[] = [
    { kind: 'text', name: 'Short answer' },
    { kind: 'textarea', name: 'Long answer' },
    { kind: 'email', name: 'Email address' },
    { kind: 'phone', name: 'Phone number' },
    { kind: 'select', name: 'Pick from a list' },
    { kind: 'files', name: 'Photos or files' },
    { kind: 'date', name: 'Date' }
]

export function defaultContactFields(): FormField[] {
    return [
        { id: crypto.randomUUID(), label: 'Your name', kind: 'text', required: true },
        { id: crypto.randomUUID(), label: 'Email', kind: 'email', required: true },
        { id: crypto.randomUUID(), label: 'Phone', kind: 'phone', required: false },
        { id: crypto.randomUUID(), label: 'Message', kind: 'textarea', required: true }
    ]
}

/** Rebuilds a form definition from untrusted input. */
export function cleanFormInput(input: unknown) {
    const r = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
    const kinds: FormFieldKind[] = [...FIELD_KINDS.map(k => k.kind), 'step']
    const fields: FormField[] = (Array.isArray(r.fields) ? r.fields : []).slice(0, 30).flatMap((raw) => {
        const f = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
        const label = str(f.label, 120)
        const kind = kinds.includes(f.kind as FormFieldKind) ? f.kind as FormFieldKind : 'text'
        if (kind === 'step') return [{ id: typeof f.id === 'string' && /^[\w-]{1,64}$/.test(f.id) ? f.id : crypto.randomUUID(), label, kind, required: false }]
        if (!label) return []
        const field: FormField = {
            id: typeof f.id === 'string' && /^[\w-]{1,64}$/.test(f.id) ? f.id : crypto.randomUUID(),
            label,
            kind,
            required: f.required === true
        }
        const chatQuestion = str(f.chatQuestion, 200)
        if (chatQuestion) field.chatQuestion = chatQuestion
        if (kind === 'select') {
            field.options = (Array.isArray(f.options) ? f.options : []).map(o => str(o, 100)).filter(Boolean).slice(0, 30)
        }
        if (kind === 'date' && f.range === true) field.range = true
        return [field]
    })
    return {
        name: str(r.name, 80) || 'Untitled form',
        fields,
        submitLabel: str(r.submitLabel, 40) || 'Send',
        successMessage: str(r.successMessage, 300) || 'Thanks, we’ve got your message and will be in touch soon.'
    }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Checks a visitor's answers against the form. Returns cleaned answers keyed by field label, or the first problem. */
const UPLOAD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/**
 * Checks a visitor's answers against the form. Returns cleaned answers keyed by field label, plus the ids of files
 * they uploaded (a files question's answer is a list of upload ids), or the first problem.
 */
export function validateSubmission(form: Pick<FormDefinition, 'fields'>, answers: Record<string, unknown>):
    { ok: true, data: Record<string, string>, files: string[] } | { ok: false, fieldId: string, message: string } {
    const data: Record<string, string> = {}
    const files: string[] = []
    for (const field of form.fields) {
        if (field.kind === 'step') continue
        if (field.kind === 'files') {
            const raw = answers[field.id]
            const ids = [...new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && UPLOAD_ID.test(x)) : [])].slice(0, FORM_FILES.max)
            if (field.required && !ids.length) return { ok: false, fieldId: field.id, message: `Please add at least one file to “${field.label}”.` }
            if (ids.length) data[field.label] = `${ids.length} ${ids.length === 1 ? 'file' : 'files'} attached`
            files.push(...ids)
            continue
        }
        if (field.kind === 'date') {
            const raw = typeof answers[field.id] === 'string' ? (answers[field.id] as string).trim() : ''
            if (!raw.replace('/', '')) {
                if (field.required) return { ok: false, fieldId: field.id, message: `Please fill in “${field.label}”.` }
                continue
            }
            const read = readDateAnswer(raw, !!field.range)
            if (!read.ok) return { ok: false, fieldId: field.id, message: read.message }
            data[field.label] = read.text
            continue
        }
        const raw = answers[field.id]
        const value = typeof raw === 'string' ? raw.trim().slice(0, field.kind === 'textarea' ? 5000 : 300) : ''
        if (field.required && !value) return { ok: false, fieldId: field.id, message: `Please fill in “${field.label}”.` }
        if (value && field.kind === 'email' && !EMAIL.test(value)) return { ok: false, fieldId: field.id, message: 'That email address doesn’t look right.' }
        if (value && field.kind === 'phone' && !/^[\d\s()+-]{6,20}$/.test(value)) return { ok: false, fieldId: field.id, message: 'That phone number doesn’t look right.' }
        if (value && field.kind === 'select' && !(field.options ?? []).includes(value)) return { ok: false, fieldId: field.id, message: `Please pick an option for “${field.label}”.` }
        if (value) data[field.label] = value
    }
    return { ok: true, data, files }
}

const DAY = 86400000
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/
/** A YYYY-MM-DD day as a UTC timestamp, or null when it isn't a real day */
function isoDay(s: string): number | null {
    const m = ISO_DAY.exec(s)
    if (!m) return null
    const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    return new Date(t).toISOString().slice(0, 10) === s ? t : null
}
const dayText = (t: number) => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace(/,/g, '')

/**
 * A date question's answer, checked and in words. The answer is "2026-12-20", or "2026-12-20/2026-12-27" when the
 * question asks for an end date too (an empty or same end date means one day). Yesterday is allowed, for visitors
 * whose day is behind ours.
 */
export function readDateAnswer(value: string, range: boolean, today = new Date()): { ok: true, text: string } | { ok: false, message: string } {
    const [a = '', b = ''] = value.trim().split('/')
    const start = isoDay(a)
    const end = range && b ? isoDay(b) : start
    if (start === null || end === null) return { ok: false, message: 'Please pick a date.' }
    const todayStart = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
    if (start < todayStart - DAY) return { ok: false, message: 'Please pick a date from today onwards.' }
    if (end < start) return { ok: false, message: 'The end date is before the start date. Please check them.' }
    const nights = Math.round((end - start) / DAY)
    if (nights > 365) return { ok: false, message: 'Please pick dates less than a year apart.' }
    if (!nights) return { ok: true, text: dayText(start) }
    return { ok: true, text: `${dayText(start)} to ${dayText(end)} (${nights} ${nights === 1 ? 'night' : 'nights'})` }
}

/** A form's questions grouped into steps (a form with no step breaks is one step). */
export function formSteps(fields: FormField[]): { title: string, fields: FormField[] }[] {
    const steps: { title: string, fields: FormField[] }[] = [{ title: '', fields: [] }]
    for (const f of fields) {
        if (f.kind !== 'step') {
            steps[steps.length - 1]!.fields.push(f)
            continue
        }
        const last = steps[steps.length - 1]!
        // A break before any question just names the first step
        if (!last.fields.length) last.title = f.label
        else steps.push({ title: f.label, fields: [] })
    }
    return steps.filter(s => s.fields.length)
}

// Kept last: Nuxt's auto-import scanner drops an export that follows an exported object or array literal
/** Photos or files a visitor can attach to one question: uploaded as they're chosen, then sent with the reply */
export const FORM_FILES = { max: 5, maxBytes: 10 * 1024 * 1024, types: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'application/pdf'] }
