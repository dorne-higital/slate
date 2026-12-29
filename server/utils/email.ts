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

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' })[c]!)

// Slate's colours (app/assets/css/main.css). Email apps ignore web fonts and SVG, so: system fonts and a PNG logo.
const C = { quarry: '#2E3445', body: '#464D5F', muted: '#6B7182', line: '#E6E9EE', page: '#F4F5F7', lichen: '#E8A33A', edge: '#B87A1E' }
const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`

/** The email as HTML and plain text: Slate's logo, a white card, the brand button with its link spelled out. */
export function renderEmail(e: Email, base: string) {
    const paras = e.text.split(/\n{2,}/).map(p => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${C.body}">${esc(p).replace(/\n/g, '<br>')}</p>`).join('')
    const rows = e.rows?.length
        ? `<table role="presentation" style="width:100%;border-collapse:collapse;margin:4px 0 20px">${e.rows.map(([k, v]) => `<tr><td style="padding:10px 12px 10px 0;border-top:1px solid ${C.line};color:${C.muted};font-size:14px;vertical-align:top;width:34%">${esc(k)}</td><td style="padding:10px 0;border-top:1px solid ${C.line};color:${C.quarry};font-size:15px;white-space:pre-wrap">${esc(v)}</td></tr>`).join('')}</table>`
        : ''
    const button = e.button
        ? `<table role="presentation" style="margin:8px 0 18px;border-collapse:separate"><tr><td style="background:${C.lichen};border-radius:8px;border-bottom:2px solid ${C.edge}"><a href="${esc(e.button.url)}" style="display:inline-block;color:${C.quarry};text-decoration:none;font-weight:800;font-size:16px;padding:13px 22px;font-family:${FONT}">${esc(e.button.label)}</a></td></tr></table>
<p style="margin:0 0 4px;font-size:13px;line-height:1.5;color:${C.muted}">Button not working? Copy this link into your browser:</p>
<p style="margin:0 0 8px;font-size:13px;line-height:1.5;word-break:break-all"><a href="${esc(e.button.url)}" style="color:${C.quarry}">${esc(e.button.url)}</a></p>`
        : ''
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(e.subject)}</title></head>
<body style="margin:0;padding:0;background:${C.page};font-family:${FONT}">
<table role="presentation" style="width:100%;background:${C.page};border-collapse:collapse"><tr><td align="center" style="padding:28px 12px 32px">
<table role="presentation" style="width:100%;max-width:560px;border-collapse:collapse">
<tr><td style="padding:0 4px 18px"><a href="${esc(base)}" style="text-decoration:none"><img src="${esc(base)}/email/slate-logo.png" width="120" height="34" alt="Slate" style="display:block;border:0;height:34px;width:120px"></a></td></tr>
<tr><td style="background:#fff;border:1px solid ${C.line};border-top:4px solid ${C.lichen};border-radius:12px;padding:32px 28px 24px">${paras}${rows}${button}</td></tr>
<tr><td style="padding:18px 4px 0;font-size:13px;line-height:1.6;color:${C.muted}">Sent by Slate, websites for small businesses, built with you.<br><a href="${esc(base)}" style="color:${C.muted}">slatecms.co.uk</a> · <a href="${esc(base)}/help" style="color:${C.muted}">Help</a></td></tr>
</table></td></tr></table></body></html>`
    const text = [e.text, e.rows?.map(([k, v]) => `${k}: ${v}`).join('\n'), e.button ? `${e.button.label}: ${e.button.url}` : '', '--\nSlate · slatecms.co.uk'].filter(Boolean).join('\n\n')
    return { html, text }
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
