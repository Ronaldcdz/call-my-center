import type { DayState } from '@/domain/edit'
import type { IsoDate, Period, Settings, Terms } from '@/domain/types'
import { KEYS, TABLES, type HoursDb, type Rows, type Saved, type TableName } from './db'
import {
  daySchema,
  entrySchema,
  periodSchema,
  settingsSchema,
  termsSchema,
  type Snapshot,
} from './schema'

const SCHEMAS = {
  days: daySchema,
  entries: entrySchema,
  terms: termsSchema,
  periods: periodSchema,
  settings: settingsSchema,
} as const

/** The row without what is only for syncing. */
export function clean<T extends TableName>(table: T, row: Rows[T]): Rows[T] {
  const data = SCHEMAS[table].parse(row)
  return (table === 'settings' ? { ...data, id: 'main' } : data) as Rows[T]
}

/**
 * The time to stamp a change with. It always goes past the latest change seen, so a device with a
 * slow clock can still change what a faster one wrote.
 */
export async function nextStamp(db: HoursDb): Promise<number> {
  const last = (await db.getMeta<number>('lastStamp')) ?? 0
  const stamp = Math.max(Date.now(), last + 1)
  await db.setMeta('lastStamp', stamp)
  return stamp
}

const inOneGo = <R>(db: HoursDb, work: () => Promise<R>) =>
  db.transaction('rw', [...TABLES.map((name) => db.rows(name)), db.meta], work)

async function put<T extends TableName>(db: HoursDb, table: T, rows: Rows[T][], stamp: number) {
  await db
    .rows(table)
    .bulkPut(
      rows.map(
        (row) => ({ ...clean(table, row), updatedAt: stamp, deleted: 0, dirty: 1 }) as Saved<T>,
      ),
    )
}

async function remove(db: HoursDb, table: TableName, keys: string[], stamp: number) {
  for (const key of keys) {
    const row = await db.rows(table).get(key)
    if (row && !row.deleted)
      await db.rows(table).put({ ...row, deleted: 1, dirty: 1, updatedAt: stamp })
  }
}

export async function readAll(db: HoursDb): Promise<Snapshot> {
  return db.transaction('r', [...TABLES.map((name) => db.rows(name))], async () => {
    const live = async <T extends TableName>(name: T) =>
      (await db.rows(name).toArray()).filter((row) => !row.deleted).map((row) => clean(name, row))
    const [settings] = await live('settings')
    return {
      days: await live('days'),
      entries: await live('entries'),
      terms: await live('terms'),
      periods: await live('periods'),
      settings: settings ? settingsSchema.parse(settings) : null,
    }
  })
}

const same = (a: object | undefined, b: object) => JSON.stringify(a) === JSON.stringify(b)

export interface DayChange {
  date: IsoDate
  state: DayState
}

/** Replaces what is written about some dates: either all of them are saved, or none. */
export const saveDays = (db: HoursDb, changes: DayChange[]) =>
  inOneGo(db, async () => {
    const stamp = await nextStamp(db)
    for (const { date, state } of changes) await writeDay(db, date, state, stamp)
  })

export const saveDay = (db: HoursDb, date: IsoDate, state: DayState) =>
  saveDays(db, [{ date, state }])

/** Touches only the rows that changed. */
async function writeDay(db: HoursDb, date: IsoDate, { day, entries }: DayState, stamp: number) {
  const [oldDay] = (await db.days.where('date').equals(date).toArray()).filter(
    (row) => !row.deleted,
  )
  const oldEntries = (await db.entries.where('date').equals(date).toArray()).filter(
    (row) => !row.deleted,
  )
  if (!day) await remove(db, 'days', [date], stamp)
  else if (!oldDay || !same(clean('days', oldDay), clean('days', day)))
    await put(db, 'days', [day], stamp)

  const changed = entries.filter((entry) => {
    const old = oldEntries.find(({ id }) => id === entry.id)
    return !old || !same(clean('entries', old), clean('entries', entry))
  })
  await put(db, 'entries', changed, stamp)
  const gone = oldEntries.filter((old) => !entries.some(({ id }) => id === old.id))
  await remove(
    db,
    'entries',
    gone.map(({ id }) => id),
    stamp,
  )
}

export const saveSettings = (db: HoursDb, settings: Settings) =>
  inOneGo(db, async () => put(db, 'settings', [{ ...settings, id: 'main' }], await nextStamp(db)))

/** Changes only some settings, on top of what is saved: two quick changes do not undo each other. */
export const changeSettings = (db: HoursDb, changes: Partial<Settings>, defaults: Settings) =>
  inOneGo(db, async () => {
    const saved = await db.settings.get('main')
    const now = saved && !saved.deleted ? settingsSchema.parse(saved) : defaults
    await put(db, 'settings', [{ ...now, ...changes, id: 'main' }], await nextStamp(db))
  })

export const saveTerms = (db: HoursDb, terms: Terms) =>
  inOneGo(db, async () => put(db, 'terms', [terms], await nextStamp(db)))

export const removeTerms = (db: HoursDb, from: IsoDate) =>
  inOneGo(db, async () => remove(db, 'terms', [from], await nextStamp(db)))

/** `replacing` is the first day the period had before being edited. */
export const savePeriod = (db: HoursDb, period: Period, replacing?: IsoDate) =>
  inOneGo(db, async () => {
    const stamp = await nextStamp(db)
    if (replacing && replacing !== period.from) await remove(db, 'periods', [replacing], stamp)
    await put(db, 'periods', [period], stamp)
  })

export const removePeriod = (db: HoursDb, from: IsoDate) =>
  inOneGo(db, async () => remove(db, 'periods', [from], await nextStamp(db)))

/** Puts a copy in the place of everything there is. With an account, the change syncs like any other. */
export const replaceAll = (db: HoursDb, snapshot: Snapshot) =>
  inOneGo(db, async () => {
    const stamp = await nextStamp(db)
    const next: { [T in TableName]: Rows[T][] } = {
      days: snapshot.days,
      entries: snapshot.entries,
      terms: snapshot.terms,
      periods: snapshot.periods,
      settings: snapshot.settings ? [{ ...snapshot.settings, id: 'main' }] : [],
    }
    for (const table of TABLES) {
      const key = KEYS[table]
      const kept = new Set(next[table].map((row) => String(row[key as keyof typeof row])))
      const now = await db.rows(table).toCollection().primaryKeys()
      await remove(
        db,
        table,
        now.filter((id) => !kept.has(id)),
        stamp,
      )
      await put(db, table, next[table], stamp)
    }
  })

/** Empties this device without telling the account. */
export const forgetAll = (db: HoursDb) =>
  inOneGo(db, async () => {
    for (const table of TABLES) await db.rows(table).clear()
    await db.meta.clear()
  })
