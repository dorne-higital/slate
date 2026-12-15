import { describe, expect, it } from 'vitest'
import { canChat, chatAsk, chatProblem, chatQuestions } from '../../shared/utils/formChat'
import { cleanFormInput } from '../../shared/utils/forms'
import type { FormField } from '../../shared/utils/forms'

const fields: FormField[] = [
    { id: 'a', label: 'First name', kind: 'text', required: true, chatQuestion: 'Alright, I’m Dan. What should I call you?' },
    { id: 's', label: 'The project', kind: 'step', required: false },
    { id: 'b', label: 'Email', kind: 'email', required: true, chatQuestion: 'Nice one, {firstName}. Best email to reach you on?' },
    { id: 'c', label: 'Phone', kind: 'phone', required: false },
    { id: 'd', label: 'What are we building?', kind: 'select', required: true, options: ['A new website', 'A fix'] }
]

describe('chat forms', () => {
    it('asks every question in order, ignoring step breaks', () => {
        expect(chatQuestions(fields).map(f => f.id)).toEqual(['a', 'b', 'c', 'd'])
    })
    it('uses the chat wording when there is one, else the label', () => {
        expect(chatAsk(fields[0]!, fields, {})).toBe('Alright, I’m Dan. What should I call you?')
        expect(chatAsk(fields[3]!, fields, {})).toBe('Phone')
    })
    it('puts in the first word of the first short answer as their name', () => {
        expect(chatAsk(fields[2]!, fields, { a: 'Sam Jones' })).toBe('Nice one, Sam. Best email to reach you on?')
        expect(chatAsk(fields[2]!, fields, {})).toBe('Nice one. Best email to reach you on?')
    })
    it('checks answers as it goes, like the server does', () => {
        expect(chatProblem(fields[2]!, 'not-an-email')).toMatch(/email/)
        expect(chatProblem(fields[2]!, 'sam@example.com')).toBeNull()
        expect(chatProblem(fields[0]!, '  ')).toMatch(/answer/)
        expect(chatProblem(fields[3]!, '')).toBeNull()
        expect(chatProblem(fields[3]!, 'call me')).toMatch(/phone/)
        expect(chatProblem(fields[4]!, 'Something else')).toMatch(/Pick/)
        expect(chatProblem(fields[4]!, 'A fix')).toBeNull()
    })
    it('falls back to the normal form when a question takes files', () => {
        expect(canChat(fields)).toBe(true)
        expect(canChat([...fields, { id: 'f', label: 'Photos', kind: 'files', required: false }])).toBe(false)
    })
    it('keeps the chat wording when the form is saved', () => {
        const f = cleanFormInput({ fields: [{ id: 'a', label: 'Name', kind: 'text', chatQuestion: '  What should I call you?  ' }, { id: 'b', label: 'Email', kind: 'email', chatQuestion: 5 }] })
        expect(f.fields[0]!.chatQuestion).toBe('What should I call you?')
        expect(f.fields[1]).not.toHaveProperty('chatQuestion')
    })
})
