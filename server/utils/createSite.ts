import { eq } from 'drizzle-orm'

/**
 * Makes a site from a template (siteTemplates.ts), owned and paid for by `userId`: its starting photos copied into
 * Media, a contact form with the template's questions, a sample menu for food businesses, and the template's pages.
 * `pages` replaces the template's own page list (applications: the pages they asked for, see applicationPages.ts).
 * Layout 'blank' makes a single empty home page.
 */
export async function createSite({ name: siteName, slug, layout: layoutKey, userId, pages: custom, hiddenSections, business }: {
    name: string
    slug: string
    layout?: string
    userId: string
    pages?: (contactFormId: string, photos: StarterPhotoMap) => StarterPage[]
    hiddenSections?: SectionKey[]
    business?: unknown
}) {
    const db = useDb()
    const blank = layoutKey === 'blank' && !custom
    const template = findTemplate(layoutKey ?? 'trade')
    const [site] = await db.insert(schema.sites).values({
        name: siteName, slug, billingUserId: userId,
        hiddenSections: hiddenSections ?? hiddenForLayout(blank ? 'blank' : template.key),
        ...(business ? { business: cleanBusinessDetails(business) } : {})
    }).returning({ id: schema.sites.id })
    const siteId = site!.id

    const extras: FormField[] = blank ? [] : template.formExtras.map(f => ({ id: crypto.randomUUID(), ...f }))
    const [contactForm] = await db.insert(schema.forms).values({
        siteId,
        ...cleanFormInput({ name: blank ? 'Contact' : template.form.name, fields: [...defaultContactFields(), ...extras] })
    }).returning({ id: schema.forms.id })

    const photos: StarterPhotoMap = blank ? {} : await copyStarterPhotos(siteId, template.key, userId)
    if (!blank && template.sampleMenu) {
        await db.insert(schema.foodMenus).values({
            siteId, name: 'Menu', intro: '', footnote: 'Please tell us about any allergies when you order.',
            sections: cleanFoodSections(template.sampleMenu.map(s => ({ name: s.name, intro: '', items: s.items.map(i => ({ ...i, price: undefined, prices: [{ label: '', price: (i.price / 100).toFixed(2) }] })) })))
        })
    }

    const pages: StarterPage[] = custom
        ? custom(contactForm!.id, photos)
        : blank
            ? [{ title: 'Home', path: '/', blocks: [{ id: crypto.randomUUID(), type: 'hero', props: { layout: 'centred', heading: siteName, text: '', buttonLabel: '', buttonUrl: '' } } as Block] }]
            : templatePages({ template, name: siteName, label: '', about: '', email: '', phone: '', town: '', formId: contactForm!.id, photos }, template.pages)

    // A photo hero looks its best with the header sitting over it; every template uses the find-us footer
    if (!blank) {
        const theme: SiteTheme = { footerStyle: 'details', ...(photos.hero ? { headerMode: 'overlay', headerOverlayText: 'light' } : {}) }
        await db.update(schema.sites).set({ theme: cleanTheme(theme) }).where(eq(schema.sites.id, siteId))
    }

    const rows = pages.map((p, i) => ({
        siteId, title: p.title, path: p.path, position: i, status: 'published' as const, blocks: p.blocks, publishedBlocks: p.blocks, publishedAt: new Date(), updatedBy: userId
    }))
    // In one go, a few pages per insert (D1's limit on values per query)
    await db.batch([
        db.insert(schema.siteMembers).values({ siteId, userId, role: 'owner' }),
        ...inChunks(rows, rowsPerInsert(schema.pages)).map(part => db.insert(schema.pages).values(part))
    ])
    return siteId
}

export async function freeSlug(base: string) {
    const db = useDb()
    const root = RESERVED_SLUGS.has(base) ? `${base}-site` : base
    for (let n = 1; n < 50; n++) {
        const candidate = n === 1 ? root : `${root}-${n}`
        const taken = await db.query.sites.findFirst({ where: eq(schema.sites.slug, candidate), columns: { id: true } })
        if (!taken) return candidate
    }
    return `${root}-${crypto.randomUUID().slice(0, 6)}`
}
