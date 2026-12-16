// A form shown as a chat (Form block › Show as › A chat): one question at a time, as message bubbles.
// It sends through the same endpoint and checks as the normal form; these are the rules the chat follows.

/** The questions a chat asks, in order (step breaks don't apply in a chat) */
export function chatQuestions(fields: FormField[]): FormField[] {
    return fields.filter(f => f.kind !== 'step')
}

/** A chat can't attach files or show a date picker, so a form with a files or date question shows as the normal form */
export function canChat(fields: FormField[]): boolean {
    return !fields.some(f => f.kind === 'files' || f.kind === 'date')
}

/** The question as the chat asks it: its chat wording or label, with {firstName} filled in (or left out, neatly) */
export function chatAsk(field: FormField, fields: FormField[], answers: Record<string, unknown>): string {
    const nameField = fields.find(f => f.kind === 'text')
    const name = String((nameField && answers[nameField.id]) ?? '').trim().split(/\s+/)[0] ?? ''
    const text = field.chatQuestion || field.label
    if (name) return text.replace(/\{firstName\}/g, name)
    return text.replace(/,?\s*\{firstName\}/g, '').replace(/\s+([.,!?])/g, '$1').trim()
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** What's wrong with an answer, said the way the chat says it, or null if it's fine */
export function chatProblem(field: FormField, raw: string): string | null {
    const v = raw.trim()
    if (!v) return field.required ? 'I need an answer to that one to carry on.' : null
    if (field.kind === 'email' && !EMAIL.test(v)) return 'That email address doesn’t look quite right. Could you check it?'
    if (field.kind === 'phone' && !/^[\d\s()+-]{6,20}$/.test(v)) return 'That phone number doesn’t look right. Numbers only, please, or skip it.'
    if (field.kind === 'select' && !(field.options ?? []).includes(v)) return 'Pick one of the answers below.'
    return null
}
