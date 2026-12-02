import { APPLICATION_PAGES } from './application'
import { businessLabel, businessLayout } from './businessTypes'
import { findTemplate } from './siteTemplates'
import { templatePages, type StarterPage } from './templatePages'

/**
 * The pages a site made from "Get started" starts with: Home, the pages they asked for and Contact, built from the
 * template for their kind of business (siteTemplates.ts), with their own words where they gave them.
 */
export function applicationPages(a: Application, contactFormId: string, photos: Partial<Record<string, { url: string, alt: string }>> = {}): StarterPage[] {
    const template = findTemplate(businessLayout(a.sector))
    return templatePages({
        template,
        name: a.business,
        label: [businessLabel(a.sector, a.sectorOther), a.town ? `in ${a.town}` : ''].filter(Boolean).join(' '),
        about: a.about,
        email: a.email,
        phone: a.phone,
        town: a.town,
        formId: contactFormId,
        photos
    }, ['Home', ...APPLICATION_PAGES.filter(p => p !== 'Home' && a.pages.includes(p))])
}
