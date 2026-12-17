import { describe, expect, it } from 'vitest'
import { stripDotColour } from '../../shared/utils/siteTheme'

describe('header strip dot colour', () => {
    it('uses the main colour on a page-coloured header', () => {
        expect(stripDotColour({ primary: '#1D5FD1', headerColour: 'page' })).toBe('primary')
    })

    it('uses the accent on a main-colour header', () => {
        expect(stripDotColour({ primary: '#1D5FD1', accent: '#F47B20', headerColour: 'primary' })).toBe('accent')
    })

    it('uses the page colour when the accent is too close to the main colour to see', () => {
        expect(stripDotColour({ primary: '#1D5FD1', accent: '#2563D9', background: '#FFFFFF', headerColour: 'primary' })).toBe('page')
    })

    it('uses the accent on a tint that matches the main colour', () => {
        expect(stripDotColour({ primary: '#1D5FD1', accent: '#F47B20', tints: ['#1D5FD1'], headerColour: 'tint1' })).toBe('accent')
    })
})
