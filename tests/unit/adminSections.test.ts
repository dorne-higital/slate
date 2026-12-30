import { describe, expect, it } from 'vitest'
import { ADMIN_SECTIONS, adminSectionFor } from '../../app/utils/adminSections'

describe('the admin’s five sections', () => {
    it('has five menu items, each opening its first tab', () => {
        expect(ADMIN_SECTIONS.map(s => s.label)).toEqual(['Today', 'Clients', 'Inbox', 'Marketing', 'System'])
        for (const s of ADMIN_SECTIONS) if (s.tabs.length) expect(s.to).toBe(s.tabs[0]!.to)
    })

    it('finds the section from the address, so old addresses stay where they belong', () => {
        expect(adminSectionFor('/admin')?.key).toBe('today')
        expect(adminSectionFor('/admin/')?.key).toBe('today')
        expect(adminSectionFor('/admin/clients')?.key).toBe('clients')
        expect(adminSectionFor('/admin/clients/3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90')?.key).toBe('clients')
        expect(adminSectionFor('/admin/applications')?.key).toBe('clients')
        expect(adminSectionFor('/admin/support')?.key).toBe('inbox')
        expect(adminSectionFor('/admin/reviews')?.key).toBe('inbox')
        expect(adminSectionFor('/admin/marketing')?.key).toBe('marketing')
        for (const p of ['/admin/system', '/admin/errors', '/admin/backups', '/admin/domains']) expect(adminSectionFor(p)?.key).toBe('system')
        expect(adminSectionFor('/sites')).toBeNull()
    })
})
