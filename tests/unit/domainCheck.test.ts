import { describe, expect, it } from 'vitest'
import { domainCheckDue } from '../../server/utils/domainCheck'

describe('domainCheckDue', () => {
    const now = Date.parse('2026-12-22T12:00:00Z')
    it('checks when nothing has been noted yet (first run after deploy)', () => expect(domainCheckDue(null, now)).toBe(true))
    it('checks while a domain added recently may still be waiting', () => expect(domainCheckDue(now + 3600_000, now)).toBe(true))
    it('skips once the waiting window has passed', () => expect(domainCheckDue(now - 1, now)).toBe(false))
    it('skips after a check found nothing waiting', () => expect(domainCheckDue(0, now)).toBe(false))
    it('checks if the note is unreadable', () => expect(domainCheckDue('nonsense', now)).toBe(true))
})
