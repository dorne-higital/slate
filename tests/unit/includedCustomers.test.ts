import { describe, expect, it } from 'vitest'
import { COMPED_INCLUDED, DEFAULT_INCLUDED, INCLUDED_FIELDS, cleanIncluded, includedFromTier, includedRows } from '../../shared/utils/included'

describe('customer accounts in what’s included', () => {
    it('is off unless Slate turns it on', () => {
        expect(DEFAULT_INCLUDED.customerAccounts).toBe(false)
        expect(cleanIncluded({}).customerAccounts).toBe(false)
        expect(cleanIncluded({ customerAccounts: 'yes' }).customerAccounts).toBe(false)
        expect(includedFromTier('studio', 0, 0).customerAccounts).toBe(false)
    })
    it('can be turned on, and Slate’s own sites have it', () => {
        expect(cleanIncluded({ customerAccounts: true }).customerAccounts).toBe(true)
        expect(cleanIncluded({}, { ...DEFAULT_INCLUDED, customerAccounts: true }).customerAccounts).toBe(true)
        expect(COMPED_INCLUDED.customerAccounts).toBe(true)
    })
    it('shows in the list and the admin form', () => {
        expect(includedRows({ ...DEFAULT_INCLUDED, customerAccounts: true })).toContain('Customer accounts')
        expect(includedRows(DEFAULT_INCLUDED)).not.toContain('Customer accounts')
        expect(INCLUDED_FIELDS.find(f => f.key === 'customerAccounts')?.kind).toBe('switch')
    })
})
