import { describe, expect, it } from 'vitest'
import { detailLines, reviewGroups } from '../../shared/utils/reviews'

describe('review details', () => {
    it('splits Label: value lines on the first colon', () => {
        expect(detailLines('Project: New website\nTime: 10:30 slot\n\n  Just a value  ')).toEqual([
            { label: 'Project', value: 'New website' },
            { label: 'Time', value: '10:30 slot' },
            { label: '', value: 'Just a value' }
        ])
        expect(detailLines('Empty:')).toEqual([])
        expect(detailLines(null)).toEqual([])
        expect(detailLines('a\nb\nc', 2)).toHaveLength(2)
    })
})

describe('review groups', () => {
    it('lists groups in order with counts, ignoring case, spacing and blanks', () => {
        expect(reviewGroups([{ group: 'Clients' }, { group: ' colleagues ' }, { group: 'clients' }, { group: '' }, {}])).toEqual([
            { key: 'clients', label: 'Clients', count: 2 },
            { key: 'colleagues', label: 'colleagues', count: 1 }
        ])
    })
})
