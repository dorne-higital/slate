import { describe, expect, it } from 'vitest'
import { applicationFromEnquiry } from '../../shared/utils/application'

const BILLY = {
    'Your name': 'Billy Bloggs',
    'Email': 'Billy@Example.com',
    'Phone': '07700 900123',
    'Business name': 'Bloggs Catering',
    'What do you need?': 'A new website',
    'What does your business do?': 'Weddings and events catering in Leeds',
    'Roughly how many pages?': '2 to 5',
    'Budget': '£500–750',
    'When would you like it?': 'Within a month',
    'Anything else?': 'We have a logo already'
}

describe('an enquiry from slatecms.co.uk becomes an application', () => {
    it('keeps every answer in the right place', () => {
        expect(applicationFromEnquiry(BILLY)).toMatchObject({
            name: 'Billy Bloggs', email: 'billy@example.com', phone: '07700 900123', business: 'Bloggs Catering',
            about: 'Weddings and events catering in Leeds', need: 'A new website', pageCount: '2 to 5',
            budget: '£500–750', timing: 'Within a month', extra: 'We have a logo already',
            sector: 'other', domain: 'unsure', plan: 'unsure', palette: 'unsure', pages: []
        })
    })

    it('copes with skipped questions', () => {
        const a = applicationFromEnquiry({ 'Your name': 'Sam', 'Email': 'sam@example.com', 'Phone': '', 'Business name': '' })
        expect(a.phone).toBe('')
        expect(a.budget).toBe('')
        // An application always has a business name: their own name stands in
        expect(a.business).toBe('Sam')
    })
})
