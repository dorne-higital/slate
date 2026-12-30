import { getTableColumns, type SQL, type Table } from 'drizzle-orm'

// Hand-written queries on D1 (SQLite). SQLite gives times back as milliseconds and true/false as 1/0, so rawRows turns
// the columns you name back into what the Postgres version answered (ISO time text, booleans, parsed JSON), keeping every API
// answer the same. Times in a query: compare with milliseconds, e.g. created_at > ${daysAgo(7)}

export interface RawOptions { dates?: string[], bools?: string[], json?: string[] }

/** The rows of a hand-written query */
export async function rawRows<T>(q: SQL, opts: RawOptions = {}): Promise<T[]> {
    const rows = await useDb().all<Record<string, unknown>>(q)
    if (!opts.dates?.length && !opts.bools?.length && !opts.json?.length) return rows as T[]
    for (const r of rows) {
        for (const k of opts.dates ?? []) if (r[k] !== null && r[k] !== undefined) r[k] = new Date(Number(r[k])).toISOString()
        for (const k of opts.bools ?? []) if (r[k] !== null && r[k] !== undefined) r[k] = Boolean(Number(r[k]))
        for (const k of opts.json ?? []) if (typeof r[k] === 'string') r[k] = JSON.parse(r[k] as string)
    }
    return rows as T[]
}

/** The first row's n, as a number (for count and sum queries) */
export async function rawNumber(q: SQL): Promise<number> {
    const [row] = await useDb().all<{ n: number | null }>(q)
    return Number(row?.n ?? 0)
}

/**
 * A long list split into pieces small enough for one D1 query each (D1 takes at most 100 values a query, and the rest of
 * the query needs a few too). For inArray over lists that can grow: run the query once per piece
 */
export function inChunks<T>(list: readonly T[], size = 90): T[][] {
    const out: T[][] = []
    for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
    return out
}

/** Runs a query once per piece of a long list (see inChunks) and joins the answers. Nothing to look up gives [] */
export async function chunked<T, R>(list: readonly T[], run: (part: T[]) => Promise<R[]>): Promise<R[]> {
    if (!list.length) return []
    return (await Promise.all(inChunks(list).map(run))).flat()
}

/** How many rows fit in one insert into this table under D1's 100-value limit (every column can take a value) */
export const rowsPerInsert = (table: Table) => Math.max(1, Math.floor(90 / Object.keys(getTableColumns(table)).length))

/** Milliseconds for "this many days ago" (and hours), to compare with a time column */
export const daysAgo = (days: number, now = Date.now()) => now - days * 86_400_000
export const hoursAgo = (hours: number, now = Date.now()) => now - hours * 3_600_000
