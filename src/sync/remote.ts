import type { SupabaseClient } from '@supabase/supabase-js'
import type { Rows, Saved, TableName } from '@/data/db'
import { clean } from '@/data/repo'

/** How each field is called in the database, and what identifies a row there. */
const COLUMNS: { [T in TableName]: Record<keyof Rows[T], string> } = {
  days: {
    date: 'date',
    scheduled: 'scheduled',
    holiday: 'holiday',
    usualStart: 'usual_start',
    usualEnd: 'usual_end',
    start: 'start_min',
    end: 'end_min',
    dispo: 'dispo',
    upvto: 'upvto',
  },
  entries: {
    id: 'id',
    date: 'date',
    kind: 'kind',
    start: 'start_min',
    end: 'end_min',
    double: 'double',
    note: 'note',
    assumed: 'assumed',
  },
  terms: {
    from: 'from_date',
    hourly: 'hourly',
    double: 'double',
    lunch: 'lunch',
    breaks: 'breaks',
    dispo: 'dispo',
  },
  periods: { from: 'from_date', to: 'to_date', payDate: 'pay_date' },
  settings: {
    id: 'id',
    winterStart: 'winter_start',
    winterEnd: 'winter_end',
    summerStart: 'summer_start',
    summerEnd: 'summer_end',
    weekdays: 'weekdays',
    otherDeductions: 'other_deductions',
    showTaxes: 'show_taxes',
  },
}

const CONFLICT: Record<TableName, string> = {
  days: 'user_id,date',
  entries: 'user_id,id',
  terms: 'user_id,from_date',
  periods: 'user_id,from_date',
  settings: 'user_id,id',
}

const PAGE = 500

type Raw = Record<string, unknown>

export interface Change<T extends TableName> {
  row: Saved<T>
  seq: number
}

/** The account's copy. Throws when it cannot be reached, so the caller can try again later. */
export interface Remote {
  push<T extends TableName>(table: T, rows: Saved<T>[]): Promise<void>
  /** Changes after `seq`, oldest first. An empty list means there are no more. */
  pull<T extends TableName>(table: T, seq: number): Promise<Change<T>[]>
}

export function supabaseRemote(client: SupabaseClient): Remote {
  return {
    async push(table, rows) {
      const fields = Object.entries(COLUMNS[table]) as [keyof (typeof rows)[number], string][]
      for (let i = 0; i < rows.length; i += PAGE) {
        const batch = rows.slice(i, i + PAGE).map((row) => ({
          ...Object.fromEntries(fields.map(([field, column]) => [column, row[field]])),
          updated_at: row.updatedAt,
          deleted: row.deleted === 1,
        }))
        const { error } = await client.from(table).upsert(batch, { onConflict: CONFLICT[table] })
        if (error) throw error
      }
    },
    async pull<T extends TableName>(table: T, seq: number) {
      const { data, error } = await client
        .from(table)
        .select()
        .gt('seq', seq)
        .order('seq')
        .limit(PAGE)
      if (error) throw error
      const fields = Object.entries<string>(COLUMNS[table])
      return (data as Raw[]).map((raw) => {
        const row = Object.fromEntries(fields.map(([field, column]) => [field, raw[column]]))
        return {
          row: {
            ...clean(table, row as unknown as Rows[T]),
            updatedAt: Number(raw.updated_at),
            deleted: raw.deleted ? 1 : 0,
            dirty: 0,
          } as Saved<T>,
          seq: Number(raw.seq),
        }
      })
    },
  }
}
