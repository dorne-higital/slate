/**
 * Slate's own email look: Slate's logo over a white card in Slate's colours. Used for emails from Slate (sign-in,
 * invites, form replies to the owner) and by the Emails section's preview of the form reply email.
 */
export interface SlateEmailParts {
    subject: string
    /** Short paragraphs; blank line between paragraphs */
    text: string
    button?: { label: string, url: string }
    /** Shown as a label/value table under the text (form replies) */
    rows?: [string, string][]
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' })[c]!)

// Slate's colours (app/assets/css/main.css). Email apps ignore web fonts and SVG, so: system fonts and a PNG logo.
const C = { quarry: '#2E3445', body: '#464D5F', muted: '#6B7182', line: '#E6E9EE', page: '#F4F5F7', lichen: '#E8A33A', edge: '#B87A1E' }
const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`

/** The email as HTML and plain text: Slate's logo, a white card, the brand button with its link spelled out. */
export function renderEmail(e: SlateEmailParts, base: string) {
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

