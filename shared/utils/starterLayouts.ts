import { SITE_TEMPLATES, findTemplate, templateTitle } from './siteTemplates'

/** The starting layouts offered when making a site without Get started: one per template (siteTemplates.ts), plus Blank. */
export interface StarterLayout {
    id: string
    name: string
    blurb: string
    /** Page titles, home first */
    pages: string[]
}

export function findStarterLayout(id: string): StarterLayout {
    if (id === 'blank') return STARTER_LAYOUTS.at(-1)!
    return STARTER_LAYOUTS.find(l => l.id === findTemplate(id).key)!
}

// Kept last: Nuxt's auto-import scanner drops exports that follow an exported array literal
export const STARTER_LAYOUTS: StarterLayout[] = [
    ...SITE_TEMPLATES.map(t => ({ id: t.key, name: t.name, blurb: t.blurb, pages: t.pages.map(p => templateTitle(t, p)) })),
    { id: 'blank', name: 'Blank', blurb: 'Just a home page, to build yourself', pages: ['Home'] }
]
