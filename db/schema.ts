import { sql } from 'drizzle-orm'
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import type { VisitSource } from '../shared/utils/attribution'
import type { Application } from '../shared/utils/application'
import type { TicketCategory, TicketSeverity } from '../shared/utils/supportTypes'
import type { Block, MenuItem, MenuSlot, PageStatus, ProjectMeta, EventMeta, SiteConnections, SiteIntegrations, SiteRole, SiteSeo, SiteSocials, SiteTheme } from '../shared/types'
import type { DomainOrderStatus } from '../shared/utils/domainPrices'
import type { FormField } from '../shared/utils/forms'
import type { FoodSection } from '../shared/utils/foodMenus'
import type { BusinessDetails } from '../shared/utils/businessDetails'
import type { FormEmailSettings } from '../shared/utils/formEmail'
import type { SiteEmails } from '../shared/utils/siteEmails'
import type { CustomerSettings } from '../shared/utils/customers'
import type { Included } from '../shared/utils/included'

// ── Better Auth tables (shape required by better-auth's drizzle adapter) ──

export const user = pgTable('user', {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text('image'),
    // Never settable from the app. Promote someone with a manual SQL UPDATE.
    isPlatformAdmin: boolean('is_platform_admin').notNull().default(false),
    // Where they first came from before signing up (shared/utils/attribution.ts)
    signupSource: jsonb('signup_source').$type<VisitSource>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
})

export const session = pgTable('session', {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
})

export const account = pgTable('account', {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
})

export const verification = pgTable('verification', {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
})

// ── Slate tables. Every row belongs to one site; site_members is the only grant of access. ──

export const sites = pgTable('sites', {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    customDomain: text('custom_domain').unique(),
    theme: jsonb('theme').$type<SiteTheme>(),
    seo: jsonb('seo').$type<SiteSeo>(),
    integrations: jsonb('integrations').$type<SiteIntegrations>(),
    socials: jsonb('socials').$type<SiteSocials>(),
    // Webhook addresses and API keys for integrations. Server-only: never sent to visitors or shown in full
    connections: jsonb('connections').$type<SiteConnections>(),
    // Whose plan this site runs on. Null = no bill (Slate's own / sites from before billing)
    billingUserId: text('billing_user_id').references(() => user.id, { onDelete: 'set null' }),
    // Where form reply notifications go (used once email sending is set up)
    replyEmail: text('reply_email'),
    // Settings › General › Form emails: who the email shows as from, and its subject (shared/utils/formEmail)
    formEmail: jsonb('form_email').$type<FormEmailSettings>(),
    // The Emails section: the look and words of the emails sent to the site's customers (shared/utils/siteEmails)
    emails: jsonb('emails').$type<SiteEmails>(),
    // Settings › Customer accounts: whether customers can sign in, and how (cleanCustomerSettings). Needs Slate's switch too
    customers: jsonb('customers').$type<CustomerSettings>(),
    // Visitors see a holding page; everything stays saved
    offline: boolean('offline').notNull().default(false),
    // Optional CMS sections tucked away for this site (SectionKey: blog, projects, forms, food). The owner can show them again
    // Where project pages live: /{projects_path}/{slug}. Changed from the Projects screen, which moves them and adds redirects
    projectsPath: text('projects_path').notNull().default('work'),
    // Settings › Business details: phone, email, address, opening hours (cleanBusinessDetails)
    business: jsonb('business').$type<BusinessDetails>(),
    hiddenSections: text('hidden_sections').array().notNull().default(sql`'{}'::text[]`),
    // Business: packs of 10 extra pages bought for this site (billed as one line across the payer's sites)
    extraPagePacks: integer('extra_page_packs').notNull().default(0),
    // Deleted sites vanish at once and are purged after 30 days; a platform admin can restore before then
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
})

export const siteMembers = pgTable('site_members', {
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
    role: text('role').$type<SiteRole>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    primaryKey({ columns: [t.siteId, t.userId] }),
    index('site_members_user_idx').on(t.userId)
])

export const pages = pgTable('pages', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    parentId: uuid('parent_id'),
    title: text('title').notNull(),
    // Full path from the site root, e.g. "/" or "/services/sofas"
    path: text('path').notNull(),
    position: integer('position').notNull().default(0),
    status: text('status').$type<PageStatus>().notNull().default('draft'),
    // What the editor is working on…
    blocks: jsonb('blocks').$type<Block[]>().notNull().default([]),
    // …and what visitors see. Publishing copies blocks → publishedBlocks.
    publishedBlocks: jsonb('published_blocks').$type<Block[]>(),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    shareImage: text('share_image'),
    noIndex: boolean('no_index').notNull().default(false),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    // 'page', 'project' (a portfolio item shown by the Projects block, at /work/…) or 'event' (at /events/…)
    kind: text('kind').$type<'page' | 'project' | 'system' | 'event'>().notNull().default('page'),
    project: jsonb('project').$type<ProjectMeta>(),
    // Dates, times, place and price when kind = 'event' (shared/utils/events.ts)
    event: jsonb('event').$type<EventMeta>(),
    updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    uniqueIndex('pages_site_path_idx').on(t.siteId, t.path)
])

// Every publish of a page, newest first, so an owner can go back to an earlier version (last 30 kept)
export const pageVersions = pgTable('page_versions', {
    id: uuid('id').primaryKey().defaultRandom(),
    pageId: uuid('page_id').notNull().references(() => pages.id, { onDelete: 'cascade' }),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    blocks: jsonb('blocks').$type<Block[]>().notNull(),
    publishedBy: text('published_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    index('page_versions_page_idx').on(t.pageId, t.createdAt)
])

// Old addresses that send visitors somewhere else (used only when no page lives at the old address)
export const redirects = pgTable('redirects', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    fromPath: text('from_path').notNull(),
    toUrl: text('to_url').notNull(),
    permanent: boolean('permanent').notNull().default(true),
    hits: integer('hits').notNull().default(0),
    lastHitAt: timestamp('last_hit_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    uniqueIndex('redirects_site_from_idx').on(t.siteId, t.fromPath)
])

// One menu per slot per site: header, footer, legal (footer small print)
export const menus = pgTable('menus', {
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    slot: text('slot').$type<MenuSlot>().notNull(),
    items: jsonb('items').$type<MenuItem[]>().notNull().default([]),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    primaryKey({ columns: [t.siteId, t.slot] })
])

// Domains a client has connected (Cloudflare for SaaS custom hostnames).
// The site's main domain is sites.custom_domain; any other domain here redirects to it.
export const domains = pgTable('domains', {
    hostname: text('hostname').primaryKey(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    cloudflareId: text('cloudflare_id'),
    // pending: waiting for the client's DNS record · active: live with HTTPS · error: Cloudflare reported a problem
    status: text('status').$type<'pending' | 'active' | 'error'>().notNull().default('pending'),
    statusDetail: text('status_detail'),
    // Cloudflare's TXT ownership record, while it still needs one (bare domains whose provider flattens the CNAME)
    verifyName: text('verify_name'),
    verifyValue: text('verify_value'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    checkedAt: timestamp('checked_at', { withTimezone: true })
}, t => [
    index('domains_site_idx').on(t.siteId)
])

// Forms a site's visitors can fill in. Placed on pages with the Form block.
export const forms = pgTable('forms', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    fields: jsonb('fields').$type<FormField[]>().notNull().default([]),
    submitLabel: text('submit_label').notNull().default('Send'),
    successMessage: text('success_message').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    index('forms_site_idx').on(t.siteId)
])

// What visitors sent. `data` is keyed by field label, as it was when they sent it.
export const formReplies = pgTable('form_replies', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    formId: uuid('form_id').notNull().references(() => forms.id, { onDelete: 'cascade' }),
    data: jsonb('data').$type<Record<string, string>>().notNull(),
    pagePath: text('page_path'),
    readAt: timestamp('read_at', { withTimezone: true }),
    doneAt: timestamp('done_at', { withTimezone: true }),
    note: text('note'),
    // Enquiries from an event page: the date asked for ("YYYY-MM-DDTHH:MM") and how many places. They count against the
    // event's places for that date until the reply is deleted or its place is given back (event_released)
    eventPageId: uuid('event_page_id'),
    eventKey: text('event_key'),
    eventPlaces: integer('event_places'),
    eventReleased: boolean('event_released').notNull().default(false),
    // When the site told them their place is confirmed (still counts against places, like a held one)
    eventConfirmedAt: timestamp('event_confirmed_at', { withTimezone: true }),
    // When the customer cancelled it from their account (event_released is set too, so the places go back)
    eventCancelledAt: timestamp('event_cancelled_at', { withTimezone: true }),
    // When the customer cleared this finished or cancelled booking from their account (the site still sees it)
    customerHiddenAt: timestamp('customer_hidden_at', { withTimezone: true }),
    // The sender's email (the form's first email field), lowercased: how a customer account finds its bookings
    email: text('email'),
    // Salted hash of the sender's IP, only for rate limiting. Never shown.
    senderHash: text('sender_hash'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    index('form_replies_form_idx').on(t.formId, t.createdAt),
    index('form_replies_site_idx').on(t.siteId, t.createdAt),
    index('form_replies_event_idx').on(t.eventPageId, t.eventKey),
    index('form_replies_email_idx').on(t.siteId, t.email)
])

// Customer accounts (shared/utils/customers.ts): people who've signed in on a client's site. Nothing to do with Slate's
// own users: a customer can only ever see their own bookings on that one site
export const customers = pgTable('customers', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    name: text('name').notNull().default(''),
    phone: text('phone').notNull().default(''),
    // The site's private notes about them
    notes: text('notes'),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    uniqueIndex('customers_site_email_idx').on(t.siteId, t.email)
])

// A signed-in customer: the cookie holds the token, only its SHA-256 is kept
export const customerSessions = pgTable('customer_sessions', {
    id: uuid('id').primaryKey().defaultRandom(),
    customerId: uuid('customer_id').notNull().references(() => customers.id, { onDelete: 'cascade' }),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    uniqueIndex('customer_sessions_token_idx').on(t.tokenHash),
    index('customer_sessions_customer_idx').on(t.customerId)
])

// Emailed sign-in links: work once, for 30 minutes. Also counted to stop anyone sending lots of them
export const customerSignIns = pgTable('customer_sign_ins', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    tokenHash: text('token_hash').notNull(),
    senderHash: text('sender_hash'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    uniqueIndex('customer_sign_ins_token_idx').on(t.tokenHash),
    index('customer_sign_ins_site_idx').on(t.siteId, t.createdAt)
])

// Photos and files visitors attach to a form. Uploaded as they're chosen (reply_id empty), then claimed by the reply
// when the form is sent. Unclaimed ones are removed the next day. Stored privately at {siteId}/replies/{id}.{ext}.
export const formUploads = pgTable('form_uploads', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    formId: uuid('form_id').notNull().references(() => forms.id, { onDelete: 'cascade' }),
    replyId: uuid('reply_id').references(() => formReplies.id, { onDelete: 'cascade' }),
    key: text('key').notNull().unique(),
    filename: text('filename').notNull(),
    contentType: text('content_type').notNull(),
    size: integer('size').notNull(),
    // Only the visitor who uploaded a file can attach it to their reply
    senderHash: text('sender_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    index('form_uploads_reply_idx').on(t.replyId),
    index('form_uploads_sender_idx').on(t.senderHash, t.createdAt)
])

// Blog. A post is live once status is 'published' and publishedAt has passed,
// so scheduling a post is just publishing it with a future date.
export const postCategories = pgTable('post_categories', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    uniqueIndex('post_categories_site_slug_idx').on(t.siteId, t.slug)
])

export const posts = pgTable('posts', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id').references(() => postCategories.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    slug: text('slug').notNull(),
    excerpt: text('excerpt'),
    coverImage: text('cover_image'),
    // Plain text: blank lines between paragraphs, "## " headings, "- " list items. Never HTML.
    body: text('body').notNull().default(''),
    status: text('status').$type<PageStatus>().notNull().default('draft'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    authorId: text('author_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    uniqueIndex('posts_site_slug_idx').on(t.siteId, t.slug),
    index('posts_site_published_idx').on(t.siteId, t.publishedAt)
])

// Invitation links. Whoever opens the link (signed in) joins the site with this role.
export const invites = pgTable('invites', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    role: text('role').$type<SiteRole>().notNull(),
    // Optional: who it's for, so the People list can say so
    label: text('label'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    acceptedBy: text('accepted_by').references(() => user.id, { onDelete: 'set null' })
}, t => [
    index('invites_site_idx').on(t.siteId)
])

// Media library: files uploaded to R2 (key = "{siteId}/{id}.{ext}"), served at /media/{key}
export const media = pgTable('media', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    key: text('key').notNull().unique(),
    filename: text('filename').notNull(),
    contentType: text('content_type').notNull(),
    size: integer('size').notNull(),
    width: integer('width'),
    height: integer('height'),
    alt: text('alt'),
    // Portfolio: starred pictures and the categories they're in (shown by the Portfolio block)
    favourite: boolean('favourite').notNull().default(false),
    categories: text('categories').array().notNull().default(sql`'{}'::text[]`),
    uploadedBy: text('uploaded_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    index('media_site_idx').on(t.siteId, t.createdAt)
])

// Food and drink menus (Lunch, Drinks…). Sections and items are one JSON list, cleaned by cleanFoodSections.
export const foodMenus = pgTable('food_menus', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    intro: text('intro').notNull().default(''),
    footnote: text('footnote').notNull().default(''),
    position: integer('position').notNull().default(0),
    sections: jsonb('sections').$type<FoodSection[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    index('food_menus_site_idx').on(t.siteId, t.position)
])

// One per paying person. A Studio plan covers several sites (sites.billing_user_id).
export const billingAccounts = pgTable('billing_accounts', {
    userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
    trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
    plan: text('plan'),
    interval: text('interval'),
    // Stripe subscription status: active, trialing, past_due, canceled, unpaid, incomplete…
    status: text('status'),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
    cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
    trialReminderSentAt: timestamp('trial_reminder_sent_at', { withTimezone: true }),
    stripeCustomerId: text('stripe_customer_id').unique(),
    stripeSubscriptionId: text('stripe_subscription_id'),
    // A special price set by a platform admin (e.g. a client moving over at what they paid before).
    // Pence per interval, on the plan's own Stripe product; used at checkout and swapped onto live subscriptions.
    customPriceId: text('custom_price_id'),
    customPlan: text('custom_plan'),
    customInterval: text('custom_interval'),
    customAmount: integer('custom_amount'),
    // Yearly Business/Studio: the free first-year domain has been given (one per account)
    freeDomainUsedAt: timestamp('free_domain_used_at', { withTimezone: true }),
    // The plan agreed in Admin → Billing (with the custom_* columns above): how they pay, 'card' or 'invoice',
    // days to pay an invoice, the first payment date, and whether it's free (features with nothing to pay)
    collection: text('collection'),
    daysUntilDue: integer('days_until_due'),
    firstPaymentAt: timestamp('first_payment_at', { withTimezone: true }),
    freePlan: boolean('free_plan').notNull().default(false),
    // What the agreement includes (pages, forms, people, storage, features), set in Admin › Clients.
    // Null: the defaults. Replaces the Starter/Business/Studio tiers (plan and custom_plan are kept as a record).
    included: jsonb('included').$type<Included>(),
    // Slate's own notes on the agreement, never shown to the client
    adminNotes: text('admin_notes'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
})

// A client cancelling their plan from Billing, with why. undoneAt is set if they keep it after all.
export const billingCancellations = pgTable('billing_cancellations', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
    siteId: uuid('site_id').references(() => sites.id, { onDelete: 'set null' }),
    reason: text('reason').notNull(),
    comment: text('comment'),
    keptBy: text('kept_by'),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    undoneAt: timestamp('undone_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
})

// One-off invoices a platform admin sends for extra work (Stripe invoices with a pay link).
export const customInvoices = pgTable('custom_invoices', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').references(() => sites.id, { onDelete: 'set null' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    stripeInvoiceId: text('stripe_invoice_id').notNull().unique(),
    number: text('number'),
    description: text('description').notNull(),
    // Pence
    total: integer('total').notNull(),
    // Stripe's: open, paid, void, uncollectible
    status: text('status').notNull(),
    hostedUrl: text('hosted_url'),
    pdfUrl: text('pdf_url'),
    dueAt: timestamp('due_at', { withTimezone: true }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
})

// Domains bought through Slate. Paid for yearly by a Stripe subscription; registered at name.com.
export const domainOrders = pgTable('domain_orders', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').references(() => sites.id, { onDelete: 'set null' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    domainName: text('domain_name').notNull(),
    // Pence a year, fixed at purchase
    price: integer('price').notNull(),
    status: text('status').$type<DomainOrderStatus>().notNull().default('pending_payment'),
    // True when Stripe was in test mode: nothing was bought from name.com
    simulated: boolean('simulated').notNull().default(true),
    // The customer's free first year (yearly plan offer): Slate doesn't invoice them until the first renewal
    freeFirstYear: boolean('free_first_year').notNull().default(false),
    // The domain's own Cloudflare zone, once its DNS has moved there from name.com
    cloudflareZoneId: text('cloudflare_zone_id'),
    // When Slate set up the owner's default email forwarding (everything @domain → their login email); null = not yet
    forwardingSetUpAt: timestamp('forwarding_set_up_at', { withTimezone: true }),
    stripeSessionId: text('stripe_session_id'),
    stripeSubscriptionId: text('stripe_subscription_id'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    index('domain_orders_site_idx').on(t.siteId),
    index('domain_orders_name_idx').on(t.domainName)
])

// Support: a site's people open tickets; platform admins answer them as "Slate"
export const supportTickets = pgTable('support_tickets', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    openedBy: text('opened_by').references(() => user.id, { onDelete: 'set null' }),
    subject: text('subject').notNull(),
    // open: waiting on Slate · answered: waiting on the customer · closed
    status: text('status').$type<'open' | 'answered' | 'closed'>().notNull().default('open'),
    // What kind of request (supportTypes.ts) and, for bugs, how bad: p1 (down) to p3 (minor). Answers to the form's questions in details.
    category: text('category').$type<TicketCategory>().notNull().default('help'),
    severity: text('severity').$type<TicketSeverity>(),
    details: jsonb('details').$type<Record<string, string>>(),
    // When someone on the site last opened it: Slate replies after this show as new
    customerSeenAt: timestamp('customer_seen_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    index('support_tickets_site_idx').on(t.siteId, t.updatedAt),
    index('support_tickets_status_idx').on(t.status, t.updatedAt)
])

export const supportMessages = pgTable('support_messages', {
    id: uuid('id').primaryKey().defaultRandom(),
    ticketId: uuid('ticket_id').notNull().references(() => supportTickets.id, { onDelete: 'cascade' }),
    authorId: text('author_id').references(() => user.id, { onDelete: 'set null' }),
    fromSlate: boolean('from_slate').notNull().default(false),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, t => [
    index('support_messages_ticket_idx').on(t.ticketId, t.createdAt)
])

// Server errors (5xx), for the platform admin Errors page and alert emails. Kept 30 days.
export const errorLogs = pgTable('error_logs', {
    id: uuid('id').primaryKey().defaultRandom(),
    // Groups repeats of the same error: hash of message + where it came from
    fingerprint: text('fingerprint').notNull(),
    message: text('message').notNull(),
    stack: text('stack'),
    status: integer('status').notNull(),
    method: text('method'),
    // Path only, never the query string (it can hold tokens)
    path: text('path'),
    host: text('host'),
    userId: text('user_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, t => [index('error_logs_created_idx').on(t.createdAt), index('error_logs_fingerprint_idx').on(t.fingerprint, t.createdAt)])

// People who registered interest on the coming-soon page
export const interestSignups = pgTable('interest_signups', {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull().unique(),
    name: text('name'),
    business: text('business'),
    // Where they first came from (shared/utils/attribution.ts)
    source: jsonb('source').$type<VisitSource>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
})

// Applications from slatecms.co.uk/get-started: Dan vets them, builds the site, then sends a login link
export const applications = pgTable('applications', {
    id: uuid('id').primaryKey().defaultRandom(),
    // new → approved (account and site made) → invited (login link sent); or declined
    status: text('status').notNull().default('new'),
    email: text('email').notNull(),
    name: text('name').notNull(),
    business: text('business').notNull(),
    // Every answer from the form (shared/utils/application.ts)
    answers: jsonb('answers').$type<Application>().notNull(),
    source: jsonb('source').$type<VisitSource>(),
    adminNote: text('admin_note'),
    // Their logo, if they uploaded one: a key in media storage under applications/ (copied to the site when it's made)
    logoKey: text('logo_key'),
    logoType: text('logo_type'),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    siteId: uuid('site_id').references(() => sites.id, { onDelete: 'set null' }),
    // The login link: only its SHA-256 is kept; one use, 7 days
    loginTokenHash: text('login_token_hash'),
    loginTokenExpires: timestamp('login_token_expires', { withTimezone: true }),
    invitedAt: timestamp('invited_at', { withTimezone: true }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, t => [index('applications_email_idx').on(t.email), index('applications_status_idx').on(t.status)])

// Reviews of Slate from the people it builds sites for: one per person, edited in place (Review Slate in the CMS).
// Dan copies them onto his own sites from Admin › Reviews. status: new → used (what he copied is kept in used_*) or hidden.
export const slateReviews = pgTable('slate_reviews', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id').notNull().unique().references(() => user.id, { onDelete: 'cascade' }),
    siteId: uuid('site_id').references(() => sites.id, { onDelete: 'set null' }),
    rating: integer('rating').notNull(),
    text: text('text').notNull(),
    nameStyle: text('name_style').notNull().default('full'),
    showLink: boolean('show_link').notNull().default(false),
    status: text('status').notNull().default('new'),
    usedText: text('used_text'),
    usedRating: integer('used_rating'),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
})

// Settings for Slate itself that Dan can change in Admin (e.g. where @slatecms.co.uk email goes)
export const platformSettings = pgTable('platform_settings', {
    key: text('key').primaryKey(),
    value: jsonb('value').$type<unknown>().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
})

// Page views on client sites, counted by Slate itself for each site's Overview (exact, unlike sampled analytics).
// Just the page and whether it started a visit: nothing about the person. Kept 13 months.
export const siteViews = pgTable('site_views', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    path: text('path').notNull(),
    // The first page in a browser tab (sessionStorage)
    visit: boolean('visit').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, t => [index('site_views_site_created_idx').on(t.siteId, t.createdAt)])

// Page views on slatecms.co.uk, counted by Slate itself for Admin → Marketing (exact, unlike sampled analytics).
// No IP address or full user agent: just the page, the referring site, country and device labels. Kept 13 months.
export const marketingViews = pgTable('marketing_views', {
    id: uuid('id').primaryKey().defaultRandom(),
    path: text('path').notNull(),
    // Another site's hostname, on the first page of a visit only
    ref: text('ref'),
    country: text('country'),
    device: text('device'),
    browser: text('browser'),
    os: text('os'),
    // The first page in a browser tab (sessionStorage), like a visit in Cloudflare's stats
    visit: boolean('visit').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, t => [index('marketing_views_created_idx').on(t.createdAt)])
