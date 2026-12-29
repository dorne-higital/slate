/**
 * Emails › New form reply: how the email about a new form reply looks in the owner's inbox.
 * Who it shows as from (the person who filled it in, or "{site} via Slate"), its subject and opening message, where
 * {name} is the person's name, {form} the form's name and {page} the page it was sent from, and whether it has an
 * "Open in Slate" button (off for owners who only use email). It's always sent from Slate's own address, with
 * Reply going to the person.
 */
import type { FormField } from './forms'

export interface FormEmailSettings {
    from: 'person' | 'site'
    subject: string
    /** The opening message; empty means Slate's standard line */
    message: string
    /** Show the "Open in Slate" button */
    button: boolean
    /** Slate's own look, or the site's colours and layout from Emails */
    look: 'slate' | 'site'
}
export const DEFAULT_FORM_EMAIL: FormEmailSettings = { from: 'person', subject: 'New message from {name}', message: '', button: true, look: 'slate' }
/** Longest subject, in characters */
export const FORM_EMAIL_SUBJECT_MAX = 150
/** Longest message, in characters */
export const FORM_EMAIL_MESSAGE_MAX = 1000

export function cleanFormEmail(input: unknown): FormEmailSettings {
    const r = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    const subject = typeof r.subject === 'string' ? r.subject.replace(/\s+/g, ' ').trim().slice(0, FORM_EMAIL_SUBJECT_MAX) : ''
    const message = typeof r.message === 'string'
        ? r.message.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, FORM_EMAIL_MESSAGE_MAX)
        : ''
    return { from: r.from === 'site' ? 'site' : 'person', subject: subject || DEFAULT_FORM_EMAIL.subject, message, button: r.button !== false, look: r.look === 'site' ? 'site' : 'slate' }
}

/** The person's name from their answers: a "Name" question, or "First name" and "Last name" put together */
export function senderName(fields: Pick<FormField, 'label' | 'kind'>[], data: Record<string, string>): string {
    const named = fields.filter(f => f.kind === 'text' && /\bname\b/i.test(f.label) && !/business|company|pet|dog|venue|event/i.test(f.label))
    const val = (f?: { label: string }) => (f ? String(data[f.label] ?? '').trim() : '')
    const first = named.find(f => /first|fore|given/i.test(f.label))
    const last = named.find(f => /last|sur|family/i.test(f.label))
    const name = first && last ? `${val(first)} ${val(last)}`.trim() : val(named.find(f => val(f)))
    return name.replace(/[\r\n<>"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
}

/** The email's "from" name, subject, opening message and whether it has the Slate button, for one reply */
export function formEmailParts(settings: Partial<FormEmailSettings> | null | undefined, siteName: string, form: { name: string, fields: Pick<FormField, 'label' | 'kind'>[] }, data: Record<string, string>, page: string | null = null) {
    const s = cleanFormEmail(settings)
    const name = senderName(form.fields, data)
    const formName = form.name.trim() || 'your form'
    const fill = (t: string) => t
        .replace(/\{name\}/gi, name || 'someone')
        .replace(/\{form\}/gi, formName)
        .replace(/\{page\}/gi, page?.trim() || 'your website')
    const subject = fill(s.subject).slice(0, 200)
    const message = s.message ? fill(s.message) : `Someone sent your ${formName} form${page ? ` on ${page}` : ''}.`
    return { fromName: s.from === 'person' && name ? name : `${siteName} via Slate`, subject, message, button: s.button, look: s.look }
}
