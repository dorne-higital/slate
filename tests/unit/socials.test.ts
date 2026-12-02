import { describe, expect, it } from 'vitest'
import { socialHandle } from '../../shared/utils/socials'

describe('socialHandle', () => {
    it('reads the account name from a profile link', () => {
        expect(socialHandle('instagram', 'https://www.instagram.com/forbeautys_sake')).toBe('@forbeautys_sake')
        expect(socialHandle('instagram', 'https://instagram.com/forbeautys_sake/?hl=en')).toBe('@forbeautys_sake')
        expect(socialHandle('tiktok', 'https://www.tiktok.com/@connelly.upholstery')).toBe('@connelly.upholstery')
        expect(socialHandle('x', 'https://x.com/slatecms')).toBe('@slatecms')
        expect(socialHandle('youtube', 'https://www.youtube.com/@slatecms')).toBe('@slatecms')
        expect(socialHandle('threads', 'https://www.threads.net/@slatecms')).toBe('@slatecms')
        expect(socialHandle('facebook', 'https://www.facebook.com/connellyupholstery')).toBe('connellyupholstery')
        expect(socialHandle('linkedin', 'https://www.linkedin.com/company/slate-cms/')).toBe('slate-cms')
        expect(socialHandle('pinterest', 'https://uk.pinterest.com/slatecms/')).toBe('@slatecms')
    })

    it('gives nothing when the link has no readable name', () => {
        expect(socialHandle('facebook', 'https://facebook.com/profile.php?id=61552474105131')).toBe('')
        expect(socialHandle('youtube', 'https://www.youtube.com/channel/UC123abc')).toBe('')
        expect(socialHandle('instagram', 'not a link')).toBe('')
    })
})
