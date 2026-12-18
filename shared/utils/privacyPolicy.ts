/**
 * The privacy policy Slate writes for every client site (served at /privacy until the owner makes their own page
 * there). Built from what the site actually does: its business details, the questions its forms ask, the tools it
 * has switched on and the services its form messages go to. Plain English, UK GDPR. A starting point the owner can
 * take over (Pages › Privacy policy › Make it my own), not legal advice.
 */
import type { SiteIntegrations } from '../types'
import type { FormField } from './forms'

export const PRIVACY_PATH = '/privacy'
export const PRIVACY_TITLE = 'Privacy policy'

export interface PrivacyInput {
    siteName: string
    business: { address?: string, email?: string, phone?: string }
    forms: { name: string, fields: Pick<FormField, 'label' | 'kind'>[] }[]
    integrations: SiteIntegrations
    /** Services the site's form messages or sign-ups are sent to (Settings › Integrations › Connections) */
    connections: ('webhook' | 'slack' | 'discord' | 'mailchimp' | 'brevo')[]
}

const list = (items: string[]) => items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`

/** The policy as rich text (## headings, - lists, **bold**), ready for a Text block. */
export function privacyPolicyText(input: PrivacyInput): string {
    const name = input.siteName.trim() || 'We'
    const i = input.integrations ?? {}
    const has = (k: PrivacyInput['connections'][number]) => input.connections.includes(k)
    const email = input.business.email?.trim()
    const phone = input.business.phone?.trim()
    const address = (input.business.address ?? '').split('\n').map(l => l.trim()).filter(Boolean).join(', ')
    const forms = input.forms.filter(f => f.fields.some(x => x.kind !== 'step'))
    const howToReach = email ? `email us at ${email}` : forms.length ? 'use the contact form on this website' : phone ? `call us on ${phone}` : 'get in touch using the details on this website'

    const out: string[] = []
    out.push(`This policy explains what personal information ${name} collects through this website, why, and what your rights are. We only collect what we need.`)

    out.push('## Who we are')
    out.push(`${name}${address ? `, ${address}` : ''}. We’re responsible for the personal information collected through this website. If you have any questions, ${howToReach}.`)

    // What we collect: one line for each thing the site actually does
    const collect: string[] = []
    for (const f of forms) {
        const questions = f.fields.filter(x => x.kind !== 'step' && x.kind !== 'files').map(x => x.label.trim()).filter(Boolean)
        const files = f.fields.some(x => x.kind === 'files')
        const what = [questions.length ? `your answers (${list(questions)})` : '', files ? 'any files you attach' : ''].filter(Boolean)
        collect.push(`**When you fill in our ${f.name.trim() || 'form'} form:** we receive ${list(what) || 'what you enter'}. We use these to reply to you and to help with what you’ve asked about.`)
    }
    if (has('mailchimp') || has('brevo')) {
        collect.push(`**When you sign up for our emails:** your details are added to our mailing list in ${has('mailchimp') ? 'Mailchimp' : 'Brevo'}. Every email has a link to unsubscribe.`)
    }
    const booking = [i.timely && 'Timely', i.fresha && 'Fresha', i.treatwell && 'Treatwell', i.calendly && 'Calendly'].filter(Boolean) as string[]
    if (booking.length) {
        collect.push(`**When you book:** online bookings are made through ${list(booking)}, which ${booking.length > 1 ? 'handle' : 'handles'} the details you enter under ${booking.length > 1 ? 'their' : 'its'} own privacy policy.`)
    }
    if (i.whatsapp) collect.push('**When you message us on WhatsApp:** we see your name, number and messages in WhatsApp, which has its own privacy policy.')
    if (i.stats !== 'off') collect.push('**Visitor numbers:** the website counts how many people visit each page, so we can see what’s useful. This doesn’t use cookies and doesn’t identify you.')
    if (i.plausible) collect.push('**Plausible Analytics:** tells us which pages are popular and where visitors come from, without cookies and without identifying you.')
    if (i.ga4) collect.push('**Google Analytics:** if you accept cookies, Google Analytics records how you use the website (pages visited, roughly where you are, your device) so we can improve it.')
    if (i.metaPixel) collect.push('**Meta Pixel:** if you accept cookies, the Meta (Facebook) Pixel lets us measure our adverts and show them to people who might be interested.')
    out.push('## What we collect and why')
    out.push(collect.length ? collect.map(c => `- ${c}`).join('\n') : 'This website doesn’t ask for any personal information.')
    out.push('We don’t sell your information, and we don’t send you marketing unless you’ve asked us to.')

    out.push('## Our legal basis')
    const bases = ['because you’ve asked us to get back to you or provide a service (taking steps towards a contract)', 'for our legitimate interest in running our business']
    if (i.ga4 || i.metaPixel || has('mailchimp') || has('brevo')) bases.push('and, for cookies and our emails, because you’ve agreed to them, which you can change your mind about at any time')
    out.push(`We use your details ${list(bases)}.`)

    out.push('## Who can see it')
    const helpers = ['Slate CMS, which hosts this website and passes on form messages']
    if (has('slack')) helpers.push('Slack, where we receive new messages')
    if (has('discord')) helpers.push('Discord, where we receive new messages')
    if (has('webhook')) helpers.push('the tools we use to manage enquiries')
    if (has('mailchimp')) helpers.push('Mailchimp for our emails')
    if (has('brevo')) helpers.push('Brevo for our emails')
    if (booking.length) helpers.push(`${list(booking)} for bookings`)
    if (i.ga4) helpers.push('Google for analytics')
    if (i.metaPixel) helpers.push('Meta for adverts')
    if (i.plausible) helpers.push('Plausible for visitor statistics')
    out.push(`Only us, and the companies that help us run the website: ${list(helpers)}. They only use your information to provide their service to us.`)

    out.push('## How long we keep it')
    out.push('We keep your messages and details only for as long as we need them to deal with your enquiry or look after you as a customer, and then delete them.')

    out.push('## Cookies')
    if (i.ga4 || i.metaPixel) {
        out.push(`${list([i.ga4 && 'Google Analytics', i.metaPixel && 'the Meta Pixel'].filter(Boolean) as string[])} only ${i.ga4 && i.metaPixel ? 'set' : 'sets'} cookies if you accept them when you first visit. You can change your choice at any time with Cookie settings at the bottom of every page.`)
    } else {
        out.push(`This website doesn’t use advertising or tracking cookies.${booking.length ? ' Booking systems may use cookies they need to work when you make a booking.' : ''}`)
    }

    out.push('## Your rights')
    out.push(`You can ask for a copy of the information we hold about you, ask us to correct or delete it, or object to how we use it. To do any of these, ${howToReach}, and we’ll reply within a month.`)
    out.push('If you’re unhappy with how we’ve handled your information, you can complain to the Information Commissioner’s Office (ico.org.uk), but please talk to us first so we can try to put it right.')

    out.push('## Changes')
    out.push('We update this page whenever we change how we use your information.')
    return out.join('\n\n')
}
