import { describe, expect, it } from 'vitest'
import { postSummary } from '../../shared/utils/blog'

describe('postSummary', () => {
    it('uses the excerpt when there is one', () => {
        expect(postSummary({ excerpt: ' Short ', body: 'Long body' })).toBe('Short')
    })
    it('takes the first paragraph, skipping headings and dropping formatting marks', () => {
        expect(postSummary({ body: '## Intro\n\nWe **re-cover** chairs, see [our work](/work).\n\nMore' })).toBe('We re-cover chairs, see our work.')
    })
    it('cuts long paragraphs at a word', () => {
        expect(postSummary({ body: 'one two three four', excerpt: '' }, 10)).toBe('one two…')
    })
})
