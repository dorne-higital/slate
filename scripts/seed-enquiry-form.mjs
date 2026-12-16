// Creates the "Project enquiry" form on the guides site (NUXT_MARKETING_SITE_ID), asked on slatecms.co.uk's home page
// while Slate is closed. Does nothing if the form is already there. Edit the questions afterwards in the CMS.
//   node --env-file=.env scripts/seed-enquiry-form.mjs                       (dev database)
//   node --env-file=.env scripts/seed-enquiry-form.mjs PROD_DATABASE_URL_UNPOOLED   (live)
import { neon } from '@neondatabase/serverless'
import { randomUUID } from 'node:crypto'

const urlVar = process.argv[2] || 'DATABASE_URL'
const sql = neon(process.env[urlVar])
const siteId = process.env.NUXT_MARKETING_SITE_ID
if (!siteId) throw new Error('NUXT_MARKETING_SITE_ID is not set')

const q = (label, kind, required, chatQuestion, options) => ({ id: randomUUID(), label, kind, required, ...(options ? { options } : {}), ...(chatQuestion ? { chatQuestion } : {}) })
const fields = [
    q('Your name', 'text', true, 'Hi, thanks for stopping by. What’s your name?'),
    q('Email', 'email', true, 'Nice to meet you, {firstName}. What’s the best email to reach you on?'),
    q('Phone', 'phone', false, 'And a phone number, if you’d like a call? You can skip this.'),
    q('Business name', 'text', false, 'What’s your business called?'),
    q('What do you need?', 'select', true, 'What can we help with?', ['A new website', 'A redesign of my current site', 'Fixes or changes to my site', 'Not sure yet']),
    q('What does your business do?', 'text', true, 'Tell us a little about what your business does.'),
    q('Roughly how many pages?', 'select', true, 'Roughly how many pages are you thinking?', ['1', '2 to 5', '6 to 10', 'More than 10', 'Not sure']),
    q('Budget', 'select', true, 'What budget do you have in mind?', ['Less than £100', '£100–250', '£250–500', '£500–750', '£750–1,000', '£1,000+', 'Not sure']),
    q('When would you like it?', 'select', true, 'When would you like it ready?', ['As soon as possible', 'In the next month', 'In the next few months', 'No rush']),
    q('Anything else?', 'textarea', false, 'Anything else we should know? Sites you like, things you need it to do. You can skip this.')
]

const [site] = await sql`select id, name from sites where id = ${siteId} and deleted_at is null`
if (!site) throw new Error('The guides site was not found')
const existing = await sql`select id from forms where site_id = ${siteId} and lower(trim(name)) = 'project enquiry'`
if (existing.length) {
    console.log('Already there:', existing[0].id)
} else {
    const [f] = await sql`insert into forms (site_id, name, fields, submit_label, success_message)
        values (${siteId}, 'Project enquiry', ${JSON.stringify(fields)}::jsonb, 'Send enquiry', 'Thanks, we’ve got it. We’ll be in touch within a working day with some thoughts and a rough price.')
        returning id`
    console.log('Created on', site.name, f.id)
}
