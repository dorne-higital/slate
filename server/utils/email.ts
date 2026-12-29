/**
 * Sends email through Resend. Without NUXT_RESEND_API_KEY (local dev) emails are logged instead.
 * Every email has a plain-text version; the HTML is Slate's logo over a simple card in Slate's colours.
 */

interface Email {
    to: string | string[]
    subject: string
    /** Short paragraphs; blank line between paragraphs */
    text: string
    button?: { label: string, url: string }
    /** Shown as a label/value table under the text (form replies) */
    rows?: [string, string][]
    replyTo?: string
    /** Display name before the address, e.g. "Bramble & Oak via Slate" */
    fromName?: string
    /** Files sent with the email (form reply photos), content as base64 */
    attachments?: { filename: string, content: string }[]
    /** Already made in the site's own look (customer emails); used instead of Slate's */
    rendered?: { html: string, text: string }
}

export async function sendEmail(e: Email): Promise<boolean> {
    const { resendApiKey, emailFrom } = useRuntimeConfig()
    const { html, text } = e.rendered ?? renderEmail(e, appUrl(''))
    const from = `${(e.fromName ?? 'Slate').replace(/[<>"]/g, '')} <${emailFrom || 'hello@slatecms.co.uk'}>`
    if (!resendApiKey) {
        console.log('[email:not-sent]', JSON.stringify({ from, to: e.to, subject: e.subject, replyTo: e.replyTo, text, attachments: e.attachments?.map(a => a.filename) }))
        return false
    }
    try {
        const res = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { 'authorization': `Bearer ${resendApiKey}`, 'content-type': 'application/json' },
            body: JSON.stringify({ from, to: e.to, subject: e.subject, html, text, reply_to: e.replyTo, ...(e.attachments?.length ? { attachments: e.attachments } : {}) })
        })
        if (!res.ok) console.error('[email] failed', res.status, (await res.text()).slice(0, 300))
        return res.ok
    } catch (err) {
        // Email is never allowed to break the action that triggered it
        console.error('[email] failed', (err as Error).message)
        return false
    }
}

/** Runs an email in the background on Workers (after the response), or awaits it elsewhere. */
export function sendInBackground(event: { waitUntil?: (p: Promise<unknown>) => void } | undefined, e: Email) {
    const p = sendEmail(e)
    if (event?.waitUntil) event.waitUntil(p)
    return p
}
