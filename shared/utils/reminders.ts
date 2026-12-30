import { safeUrl } from './blockTypes'

/**
 * Reminders Dan leaves for himself in Admin: each waits until its date (UK), then shows in Today's "Needs you" until
 * he marks it done. Kept as one list in platform_settings (server/utils/reminders.ts). Platform admins only.
 */
export interface Reminder { id: string, text: string, link: string, showFrom: string, createdAt: string }
export interface ReminderInput { text: string, link: string, showFrom: string }

export const REMINDER_MAX_TEXT = 300
export const REMINDER_MAX = 50

const isDate = (v: unknown): v is string => {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
    const d = new Date(`${v}T00:00:00Z`)
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}

/** What the admin typed, cleaned, or what to fix */
export function cleanReminderInput(raw: { text?: unknown, link?: unknown, showFrom?: unknown } | null | undefined): ReminderInput | string {
    const text = typeof raw?.text === 'string' ? raw.text.trim() : ''
    if (!text) return 'Write what the reminder should say.'
    if (text.length > REMINDER_MAX_TEXT) return `Keep the reminder to ${REMINDER_MAX_TEXT} characters.`
    if (!isDate(raw?.showFrom)) return 'Choose the date it should appear.'
    const link = typeof raw?.link === 'string' ? safeUrl(raw.link.slice(0, 500)) : ''
    return { text, link, showFrom: raw.showFrom }
}

/** The saved list, keeping only well-formed reminders */
export function readReminders(raw: unknown): Reminder[] {
    if (!Array.isArray(raw)) return []
    return raw.filter((r): r is Reminder => !!r && typeof r === 'object'
        && typeof r.id === 'string' && typeof r.text === 'string' && typeof r.link === 'string' && isDate(r.showFrom) && typeof r.createdAt === 'string')
}

/** Due (their date has come, oldest first) and upcoming (soonest first). `today` is the UK date, YYYY-MM-DD */
export function splitReminders(list: Reminder[], today: string) {
    const sorted = [...list].sort((a, b) => a.showFrom.localeCompare(b.showFrom) || a.createdAt.localeCompare(b.createdAt))
    return { due: sorted.filter(r => r.showFrom <= today), upcoming: sorted.filter(r => r.showFrom > today) }
}
