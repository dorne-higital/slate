// Admin's menu: five sections, some with tabs. Pages keep their own addresses; the header works out the section from the
// address and shows its tabs (design: docs/superpowers/specs/2026-12-30-admin-tidy-design.md)
export interface AdminTab { to: string, label: string, badge?: 'applications' | 'support' | 'reviews' | 'errors' }
export interface AdminSection { key: 'today' | 'clients' | 'inbox' | 'marketing' | 'system', label: string, to: string, tabs: AdminTab[] }

/** A site action that needs confirming in Admin › Clients (AdminSiteDialogs.vue) */
export interface SiteAction { kind: 'hand' | 'delete' | 'purge', site: { id: string, name: string } }

/** The section an admin address belongs to, or null outside the admin */
export function adminSectionFor(path: string): AdminSection | null {
    const p = path.replace(/\/+$/, '') || '/'
    if (p === '/admin') return ADMIN_SECTIONS[0]!
    const under = (to: string) => p === to || p.startsWith(`${to}/`)
    return ADMIN_SECTIONS.find(s => s.key !== 'today' && (under(s.to) || s.tabs.some(t => under(t.to)))) ?? null
}

/** The five menu items, in order. A section with tabs opens its first one */
export const ADMIN_SECTIONS: AdminSection[] = [
    { key: 'today', label: 'Today', to: '/admin', tabs: [] },
    { key: 'clients', label: 'Clients', to: '/admin/clients', tabs: [{ to: '/admin/clients', label: 'Sites' }, { to: '/admin/applications', label: 'Applications', badge: 'applications' }] },
    { key: 'inbox', label: 'Inbox', to: '/admin/support', tabs: [{ to: '/admin/support', label: 'Support', badge: 'support' }, { to: '/admin/reviews', label: 'Reviews', badge: 'reviews' }] },
    { key: 'marketing', label: 'Marketing', to: '/admin/marketing', tabs: [] },
    { key: 'system', label: 'System', to: '/admin/system', tabs: [{ to: '/admin/system', label: 'Health' }, { to: '/admin/errors', label: 'Errors', badge: 'errors' }, { to: '/admin/backups', label: 'Backups' }, { to: '/admin/domains', label: 'Domains' }] }
]
