import { eq } from 'drizzle-orm'

// Admin reminders (shared/utils/reminders.ts), one list in platform_settings
const KEY = 'admin_reminders'

export async function loadReminders(): Promise<Reminder[]> {
    const [row] = await useDb().select({ value: schema.platformSettings.value }).from(schema.platformSettings).where(eq(schema.platformSettings.key, KEY))
    return readReminders(row?.value ?? null)
}

async function saveReminders(list: Reminder[]) {
    await useDb().insert(schema.platformSettings).values({ key: KEY, value: list })
        .onConflictDoUpdate({ target: schema.platformSettings.key, set: { value: list, updatedAt: new Date() } })
}

/** Due and upcoming, by today's UK date */
export async function remindersNow() {
    return splitReminders(await loadReminders(), ukNow().slice(0, 10))
}

const inputOrThrow = (raw: unknown) => {
    const input = cleanReminderInput(raw as Parameters<typeof cleanReminderInput>[0])
    if (typeof input === 'string') throw createError({ statusCode: 400, statusMessage: input })
    return input
}

export async function addReminder(raw: unknown) {
    const input = inputOrThrow(raw)
    const list = await loadReminders()
    if (list.length >= REMINDER_MAX) throw createError({ statusCode: 400, statusMessage: `You have ${REMINDER_MAX} reminders already. Mark some done first.` })
    await saveReminders([...list, { id: crypto.randomUUID(), ...input, createdAt: new Date().toISOString() }])
    return remindersNow()
}

export async function changeReminder(id: string, raw: unknown) {
    const input = inputOrThrow(raw)
    const list = await loadReminders()
    if (!list.some(r => r.id === id)) throw createError({ statusCode: 404, statusMessage: 'That reminder has gone. Refresh the page.' })
    await saveReminders(list.map(r => r.id === id ? { ...r, ...input } : r))
    return remindersNow()
}

/** Done, or deleted before its date: either way it goes */
export async function removeReminder(id: string) {
    const list = await loadReminders()
    await saveReminders(list.filter(r => r.id !== id))
    return remindersNow()
}
