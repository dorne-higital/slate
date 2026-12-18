import { eq } from 'drizzle-orm'

type Site = typeof schema.sites.$inferSelect

/** Whether Slate writes this site's privacy policy (on unless the owner switched it off in Pages) */
export const autoPrivacy = (site: Site) => site.seo?.privacyPolicy !== 'off'

/** The footer's legal links, with "Privacy policy" added when Slate writes one and the owner hasn't linked one */
export function withPrivacyLink(site: Site, legal: MenuItem[]): MenuItem[] {
    if (!autoPrivacy(site) || legal.some(i => i.url === PRIVACY_PATH)) return legal
    return [...legal, { id: 'slate-privacy', label: PRIVACY_TITLE, url: PRIVACY_PATH, depth: 0 }]
}

/** The privacy policy Slate writes for this site right now, as page blocks (shared/utils/privacyPolicy) */
export async function privacyPolicyBlocks(site: Site): Promise<Block[]> {
    const forms = await useDb().select({ name: schema.forms.name, fields: schema.forms.fields }).from(schema.forms).where(eq(schema.forms.siteId, site.id))
    const connections = (Object.keys(site.connections ?? {}) as PrivacyInput['connections']).filter(k => ['webhook', 'slack', 'discord', 'mailchimp', 'brevo'].includes(k))
    const body = privacyPolicyText({
        siteName: site.name,
        business: cleanBusinessDetails(site.business ?? {}),
        forms,
        integrations: site.integrations ?? {},
        connections
    })
    const block = newBlock('text')
    block.id = 'slate-privacy'
    Object.assign(block.props, { heading: PRIVACY_TITLE, body, align: 'left', size: 'normal', eyebrow: '', sectionSpace: 'roomy' })
    return [block]
}
