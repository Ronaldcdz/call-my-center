import Dexie, { type Table } from 'dexie'
import type { Day, Entry, Period, Settings, Terms } from '@/domain/types'

/**
 * What every row carries besides its data. Nothing is really deleted: a row marked `deleted` tells
 * the other devices that it is gone.
 */
export interface Tracked {
  /** When it was changed, in milliseconds. The latest change wins. */
  updatedAt: number
  deleted: 0 | 1
  /** 1 until the account has it. Always 1 for someone without an account. */
  dirty: 0 | 1
}

export type SettingsRow = Settings & { id: 'main' }

export interface Rows {
  days: Day
  entries: Entry
  terms: Terms
  periods: Period
  settings: SettingsRow
}

export type TableName = keyof Rows
export type Saved<T extends TableName> = Rows[T] & Tracked

/** The column that identifies a row in each table. */
export const KEYS = {
  days: 'date',
  entries: 'id',
  terms: 'from',
  periods: 'from',
  settings: 'id',
} as const satisfies { [T in TableName]: keyof Rows[T] }

export const TABLES = Object.keys(KEYS) as TableName[]

interface Meta {
  key: string
  value: unknown
}

export class HoursDb extends Dexie {
  days!: Table<Saved<'days'>, string>
  entries!: Table<Saved<'entries'>, string>
  terms!: Table<Saved<'terms'>, string>
  periods!: Table<Saved<'periods'>, string>
  settings!: Table<Saved<'settings'>, string>
  meta!: Table<Meta, string>

  constructor(name = 'call-my-center') {
    super(name)
    // Never edit a version that has been published: add the next one with its `upgrade`.
    this.version(1).stores({
      days: 'date, dirty',
      entries: 'id, date, dirty',
      terms: 'from, dirty',
      periods: 'from, dirty',
      settings: 'id, dirty',
      meta: 'key',
    })
  }

  rows<T extends TableName>(name: T): Table<Saved<T>, string> {
    return this.table(name)
  }

  async getMeta<V>(key: string): Promise<V | undefined> {
    return (await this.meta.get(key))?.value as V | undefined
  }

  async setMeta(key: string, value: unknown) {
    await this.meta.put({ key, value })
  }
}
