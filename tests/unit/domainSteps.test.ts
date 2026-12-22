import { describe, expect, it } from 'vitest'
import { domainSteps } from '../../shared/utils/domains'

const states = (s: ReturnType<typeof domainSteps>) => s.map(x => x.state)

describe('domain progress line', () => {
    it('waits for records until Cloudflare has seen them', () => {
        expect(states(domainSteps('pending', 'records'))).toEqual(['done', 'current', 'todo', 'todo'])
        expect(states(domainSteps('pending', null))).toEqual(['done', 'current', 'todo', 'todo'])
    })
    it('then waits for the certificate', () => {
        expect(states(domainSteps('pending', 'certificate'))).toEqual(['done', 'done', 'current', 'todo'])
    })
    it('is all done once live', () => {
        expect(states(domainSteps('active', null))).toEqual(['done', 'done', 'done', 'done'])
    })
    it('shows nothing as in progress when there is a problem', () => {
        expect(states(domainSteps('error', null))).not.toContain('current')
    })
})
