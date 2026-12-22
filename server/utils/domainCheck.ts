/**
 * The 10-minute domain check used to query the database every time, which kept Neon's compute awake around the clock
 * (it sleeps after 5 idle minutes) and used up the free plan's compute hours. Now a small note in storage says until
 * when a domain could still be waiting: a domain being added sets it 14 days ahead (the check's own window), and a check
 * that finds nothing waiting sets it to 0. While it's in the past, the check doesn't touch the database.
 */
const KEY = 'domains-busy-until'
const WINDOW = 14 * 24 * 3600 * 1000

/** Pure: whether the check should look in the database, given the stored note. No note (or a bad one) means look. */
export function domainCheckDue(note: unknown, now = Date.now()) {
    const until = typeof note === 'number' ? note : typeof note === 'string' && /^\d+$/.test(note) ? Number(note) : null
    return until === null || until > now
}

export async function domainCheckNeeded() {
    const note = await useStorage('state').getItem(KEY).catch(() => null)
    return domainCheckDue(note)
}

/** Call whenever a domain starts waiting on Cloudflare or a bought domain's zone is set up. */
export async function markDomainsBusy() {
    await useStorage('state').setItem(KEY, Date.now() + WINDOW).catch(err => console.error('[domains] could not note a pending domain', err))
}

export async function markDomainsIdle() {
    await useStorage('state').setItem(KEY, 0).catch(() => {})
}
