import { getTableColumns, getTableName, is, Table } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import * as schema from '../../db/schema'
import before from './fixtures/schema-names.json'

// Moving to D1 changed every column's type but must not rename, drop or loosen anything
// (fixtures/schema-names.json was taken from the Postgres schema just before; ! means not null)
describe('the D1 schema', () => {
    it('has every table and column the Postgres schema had, with the same names and not-null rules', () => {
        const now: Record<string, string[]> = {}
        for (const v of Object.values(schema)) if (is(v, Table)) now[getTableName(v)] = Object.values(getTableColumns(v)).map(c => `${c.name}${c.notNull ? '!' : ''}`).sort()
        expect(now).toEqual(before)
    })
    it('is SQLite', () => {
        expect(String((schema.sites as unknown as { constructor: { name: string } }).constructor.name)).toBe('SQLiteTable')
    })
})
