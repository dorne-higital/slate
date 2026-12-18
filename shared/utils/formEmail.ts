/**
 * Settings › General › Form emails: how the email about a new form reply looks in the owner's inbox.
 * Who it shows as from (the person who filled it in, or "{site} via Slate") and its subject, where {name} is the
 * person's name and {form} the form's name. It's always sent from Slate's own address, with Reply going to the person.
 */
import type { FormField } from './forms'

export interface FormEmailSettings {
    from: 'person' | 'site'
    subject: string
}
export const DEFAULT_FORM_EMAIL: FormEmailSettings = { from: 'person', subject: 'New message from {name}' }
export const FORM_EMAIL_SUBJECT_MAX = 150

export function cleanFormEmail(input: unknown): FormEmailSettings {
    const r = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    const subject = typeof r.subject === 'string' ? r.subject.replace(/\s+/g, ' ').trim().slice(0, FORM_EMAIL_SUBJECT_MAX) : ''
    return { from: r.from === 'site' ? 'site' : 'person', subject: subject || DEFAULT_FORM_EMAIL.subject }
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

/** The email's "from" name and subject for one reply */
export function formEmailParts(settings: FormEmailSettings | null | undefined, siteName: string, form: { name: string, fields: Pick<FormField, 'label' | 'kind'>[] }, data: Record<string, string>) {
    const s = cleanFormEmail(settings)
    const name = senderName(form.fields, data)
    const viaSlate = `${siteName} via Slate`
    const subject = s.subject
        .replace(/\{name\}/gi, name || 'someone')
        .replace(/\{form\}/gi, form.name.trim() || 'your form')
        .slice(0, 200)
    return { fromName: s.from === 'person' && name ? name : viaSlate, subject }
}
