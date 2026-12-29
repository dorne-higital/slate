/**
 * Kinds of business for the "Get started" form, grouped, each mapped to the closest starting template
 * (shared/utils/siteTemplates.ts). Older applications stored one of the five broad SECTORS slugs, which still work.
 */
export interface BusinessType { key: string, label: string, layout: string }
export interface BusinessGroup { name: string, items: BusinessType[] }

const t = (layout: string, ...labels: string[]): BusinessType[] =>
    labels.map(label => ({ key: label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), label, layout }))

/** Keys saved before accents were handled ("Café" became "caf") */
const RENAMED: Record<string, string> = { caf: 'cafe' }
const find = (key: string) => BUSINESS_TYPES.flatMap(g => g.items).find(i => i.key === (RENAMED[key] ?? key))

/** How the old broad kinds read, for applications saved before the groups */
const OLD_LABELS: Record<string, string> = {
    'trades': 'Plumbers, electricians, builders and decorators',
    'salons-and-clinics': 'Hair and beauty salons, therapists and clinics',
    'shops-and-cafes': 'Independent shops, cafés, bakeries and makers',
    'restaurants-and-pubs': 'Restaurants, pubs, takeaways and tearooms',
    'clubs-and-charities': 'Sports clubs, charities and community groups',
    'freelancers-and-studios': 'Designers, developers and small agencies'
}

const OLD: Record<string, string> = { 'trades': 'trade', 'salons-and-clinics': 'beauty', 'shops-and-cafes': 'shop', 'restaurants-and-pubs': 'food', 'clubs-and-charities': 'club', 'freelancers-and-studios': 'studio' }

/** The starting layout for a kind of business ('blank' when unknown or 'other'). */
export function businessLayout(key: string): string {
    return find(key)?.layout ?? OLD[key] ?? 'blank'
}

/** A kind of business in words: their own words for "Something else". */
export function businessLabel(key: string, other = ''): string {
    if (key === 'other') return other || 'Something else'
    return find(key)?.label
        ?? OLD_LABELS[key]
        ?? key
}

// Kept last: Nuxt's auto-import scanner drops exports that follow an exported array literal
export const BUSINESS_TYPES: BusinessGroup[] = [
    { name: 'Trades and home services', items: t('trade', 'Plumber', 'Electrician', 'Builder', 'Roofer', 'Painter and decorator', 'Joiner or carpenter', 'Plasterer', 'Heating and gas engineer', 'Landscaper or gardener', 'Cleaner', 'Locksmith', 'Removals', 'Handyman', 'Kitchen and bathroom fitter', 'Upholsterer') },
    { name: 'Hair, beauty and health', items: [...t('beauty', 'Hair salon', 'Barber', 'Beauty or nail salon'), ...t('health', 'Massage or therapist', 'Physio or chiropractor', 'Dentist', 'Clinic', 'Personal trainer', 'Yoga or Pilates', 'Counsellor')] },
    { name: 'Food, drink and shops', items: [...t('food', 'Café', 'Restaurant or takeaway', 'Pub or bar', 'Bakery'), ...t('shop', 'Shop', 'Florist', 'Butcher or deli', 'Maker or crafts', 'Online shop')] },
    { name: 'Professional and creative', items: [...t('studio', 'Photographer', 'Designer', 'Web or app developer', 'Marketing or agency', 'Videographer', 'Artist or illustrator', 'Musician or band'), ...t('professional', 'Accountant or bookkeeper', 'Solicitor', 'Consultant', 'Estate or letting agent', 'Tutor or teacher', 'Driving instructor')] },
    { name: 'Community, events and other', items: [...t('club', 'Sports club', 'Charity', 'Community group', 'Church', 'School or nursery'), ...t('studio', 'Wedding or events'), ...t('pet', 'Dog groomer or walker', 'Pet sitter or boarding'), ...t('trade', 'Car garage or mechanic'), ...t('shop', 'Holiday let or B&B'), ...t('professional', 'Childminder')] }
]
