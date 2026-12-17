import { describe, expect, it } from 'vitest'
import { cleanSlateReview, reviewChanged, reviewerName } from '../../shared/utils/slateReview'

const ok = { rating: 5, text: 'Dan built our site in a week.', nameStyle: 'full', siteId: null, showLink: false, permission: true }

describe('cleaning a review of Slate', () => {
    it('keeps a good review', () => {
        expect(cleanSlateReview(ok)).toEqual({ value: { rating: 5, text: 'Dan built our site in a week.', nameStyle: 'full', siteId: null, showLink: false } })
    })

    it('asks for stars', () => {
        expect(cleanSlateReview({ ...ok, rating: 0 })).toEqual({ error: 'Choose from one to five stars' })
        expect(cleanSlateReview({ ...ok, rating: 6 })).toEqual({ error: 'Choose from one to five stars' })
    })

    it('asks for some words', () => {
        expect(cleanSlateReview({ ...ok, text: '   ' })).toEqual({ error: 'Add a few words about Slate' })
    })

    it('needs permission to show it', () => {
        expect(cleanSlateReview({ ...ok, permission: false })).toEqual({ error: 'Tick the box to let Slate show your review' })
    })

    it('trims and caps the words, and falls back to the full name', () => {
        const r = cleanSlateReview({ ...ok, text: `  ${'a'.repeat(1500)}  `, nameStyle: 'nickname' })
        expect('value' in r && r.value.text.length).toBe(1000)
        expect('value' in r && r.value.nameStyle).toBe('full')
    })

    it('only links a site that was chosen', () => {
        const r = cleanSlateReview({ ...ok, siteId: 'not-a-uuid', showLink: true })
        expect('value' in r && r.value).toMatchObject({ siteId: null, showLink: false })
    })
})

describe('how a reviewer is named', () => {
    it('full name and business', () => {
        expect(reviewerName('Craig Bell', 'CK Bell', 'full')).toBe('Craig Bell, CK Bell')
    })

    it('first name and business', () => {
        expect(reviewerName('Craig Bell', 'CK Bell', 'first')).toBe('Craig, CK Bell')
    })

    it('business only, or the name when there is no business', () => {
        expect(reviewerName('Craig Bell', 'CK Bell', 'business')).toBe('CK Bell')
        expect(reviewerName('Craig Bell', null, 'business')).toBe('Craig Bell')
        expect(reviewerName('Craig Bell', null, 'first')).toBe('Craig')
    })
})

describe('changed since used', () => {
    it('spots an edit after Dan used it', () => {
        expect(reviewChanged({ status: 'used', text: 'New words', rating: 5, usedText: 'Old words', usedRating: 5 })).toBe(true)
        expect(reviewChanged({ status: 'used', text: 'Same', rating: 4, usedText: 'Same', usedRating: 5 })).toBe(true)
        expect(reviewChanged({ status: 'used', text: 'Same', rating: 5, usedText: 'Same', usedRating: 5 })).toBe(false)
        expect(reviewChanged({ status: 'new', text: 'Any', rating: 5, usedText: null, usedRating: null })).toBe(false)
    })
})
