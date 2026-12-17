import { describe, expect, it } from 'vitest'
import { BLOCK_TYPES, choice } from '../../shared/utils/blockTypes'

const defaults = (type: string) => BLOCK_TYPES.find(b => b.type === type)!.defaults as Record<string, unknown>

describe('questions and answers: open answers', () => {
    it('new blocks open one answer at a time', () => {
        expect(choice('faq', 'open', defaults('faq').open)).toBe('one')
    })

    it('blocks saved before the setting also open one at a time', () => {
        expect(choice('faq', 'open', undefined)).toBe('one')
    })

    it('can allow any number open at once', () => {
        expect(choice('faq', 'open', 'many')).toBe('many')
    })
})

describe('logos and tools: line up', () => {
    it('new blocks are centred', () => {
        expect(choice('logos', 'align', defaults('logos').align)).toBe('centre')
    })

    it('blocks saved before the setting stay on the left, where they were', () => {
        expect(choice('logos', 'align', undefined)).toBe('left')
    })

    it('can sit on the right', () => {
        expect(choice('logos', 'align', 'right')).toBe('right')
    })
})
