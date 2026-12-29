import { describe, expect, it } from 'vitest'
import { renderEmail } from '../../shared/utils/slateEmail'

const BASE = 'https://slatecms.co.uk'

describe('Slate emails', () => {
    const { html, text } = renderEmail({
        to: 'billy@example.com',
        subject: 'Your Bloggs Catering website is ready',
        text: 'Hi Billy,\n\nYour site is ready. <b>not bold</b>',
        button: { label: 'Choose your password', url: `${BASE}/welcome?token=abc&x=1` }
    }, BASE)

    it('carries the Slate logo, linked home', () => {
        expect(html).toContain(`src="${BASE}/email/slate-logo.png"`)
        expect(html).toContain('alt="Slate"')
        expect(html).toContain(`href="${BASE}"`)
    })

    it('uses the brand button and spells the link out for when the button doesn’t work', () => {
        expect(html).toContain('background:#E8A33A')
        expect(html).toContain('Choose your password')
        // The button, the backup link, and that link's visible text
        expect(html.match(/welcome\?token=abc&amp;x=1/g)?.length).toBe(3)
    })

    it('escapes what it’s given', () => {
        expect(html).toContain('&lt;b&gt;not bold&lt;/b&gt;')
        expect(html).not.toContain('<b>not bold</b>')
    })

    it('has a plain-text version with the link', () => {
        expect(text).toContain('Your site is ready.')
        expect(text).toContain(`Choose your password: ${BASE}/welcome?token=abc&x=1`)
        expect(text).toContain('Slate · slatecms.co.uk')
    })
})
