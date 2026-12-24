import { KEYS, TABLES, type HoursDb, type Saved, type TableName } from '@/data/db'
import { nextStamp } from '@/data/repo'
import type { Remote } from './remote'

/** When both copies have these on the first sync, the account's stay: this device was just set up. */
const ACCOUNT_WINS: TableName[] = ['settings', 'terms', 'periods']

const keyOf = <T extends TableName>(table: T, row: Saved<T>) =>
  String((row as unknown as Record<string, unknown>)[KEYS[table]])

/** The device was unlinked while it was syncing: whoever left must not get their data back here. */
export class UnlinkedError extends Error {}

/** Every write happens only while the device still belongs to that account. */
const whileLinked = <R>(db: HoursDb, userId: string, work: () => Promise<R>) =>
  db.transaction('rw', [...TABLES.map((table) => db.rows(table)), db.meta], async () => {
    if ((await db.getMeta<string>('userId')) !== userId) throw new UnlinkedError()
    return work()
  })

/** Brings what changed in the account. The latest change to each row stays. */
async function pull(
  db: HoursDb,
  remote: Remote,
  userId: string,
  table: TableName,
  firstTime: boolean,
) {
  const cursorKey = `cursor:${table}`
  for (;;) {
    const cursor = (await db.getMeta<number>(cursorKey)) ?? 0
    const changes = await remote.pull(table, cursor)
    if (changes.length === 0) return
    await whileLinked(db, userId, async () => {
      let last = (await db.getMeta<number>('lastStamp')) ?? 0
      for (const { row } of changes) {
        last = Math.max(last, row.updatedAt)
        const local = await db.rows(table).get(keyOf(table, row))
        const accountWins = firstTime && ACCOUNT_WINS.includes(table)
        if (!local || accountWins || row.updatedAt >= local.updatedAt) await db.rows(table).put(row)
      }
      await db.setMeta('lastStamp', last)
      await db.setMeta(cursorKey, changes.at(-1)!.seq)
    })
  }
}

async function push(db: HoursDb, remote: Remote, userId: string, table: TableName) {
  const pending = await db.rows(table).where('dirty').equals(1).toArray()
  if (pending.length === 0) return
  await remote.push(table, pending)
  await whileLinked(db, userId, async () => {
    for (const sent of pending) {
      const now = await db.rows(table).get(keyOf(table, sent))
      // If it changed again while it was being sent, it is still pending.
      if (now?.updatedAt === sent.updatedAt) await db.rows(table).put({ ...now, dirty: 0 })
    }
  })
}

/** The account's rates and dates replace the ones of this device, also those with other dates. */
async function dropOwnSetup(db: HoursDb) {
  for (const table of ACCOUNT_WINS) {
    const rows = await db.rows(table).toArray()
    if (rows.some((row) => !row.dirty && !row.deleted))
      await db.rows(table).where('dirty').equals(1).delete()
  }
}

/**
 * One device deleted a day and another wrote on it: whatever came last stays. Something written
 * after the deletion brings the day back as it was, and what was written before goes with it.
 * At the very same time, what was written stays: a deletion can be repeated, lost notes cannot.
 */
async function settleDeletedDays(db: HoursDb) {
  const deleted = (await db.days.toArray()).filter((day) => day.deleted)
  if (deleted.length === 0) return
  const live = (await db.entries.toArray()).filter(
    (entry) => !entry.deleted && entry.kind !== 'note',
  )
  for (const day of deleted) {
    const orphans = live.filter((entry) => entry.date === day.date)
    if (orphans.length === 0) continue
    const updatedAt = await nextStamp(db)
    const change = { updatedAt, dirty: 1 } as const
    if (orphans.some((entry) => entry.updatedAt >= day.updatedAt)) {
      const together = (await db.entries.where('date').equals(day.date).toArray()).filter(
        (entry) => entry.deleted && entry.updatedAt === day.updatedAt,
      )
      await db.days.put({ ...day, ...change, deleted: 0 })
      await db.entries.bulkPut(together.map((entry) => ({ ...entry, ...change, deleted: 0 })))
    } else {
      await db.entries.bulkPut(orphans.map((entry) => ({ ...entry, ...change, deleted: 1 })))
    }
  }
}

/**
 * Leaves this device and the account with the same rows. It can stop at any point and be run again:
 * what was not sent is still marked, and what was not read is still after the cursor.
 */
export async function syncOnce(db: HoursDb, remote: Remote, userId: string): Promise<void> {
  const linked = await db.getMeta<string>('userId')
  if (linked && linked !== userId) throw new OtherAccountError()
  const firstTime = !(await db.getMeta<boolean>('firstSyncDone'))
  if (!linked) await db.setMeta('userId', userId)

  // Reading first means that a change made here now is stamped after everything already in the
  // account, and that the first sync knows what the account had.
  for (const table of TABLES) await pull(db, remote, userId, table, firstTime)
  await whileLinked(db, userId, async () => {
    if (firstTime) await dropOwnSetup(db)
    await settleDeletedDays(db)
    await db.setMeta('firstSyncDone', true)
  })
  for (const table of TABLES) await push(db, remote, userId, table)
  // Picks up what the account kept instead of ours, when something else changed it meanwhile.
  for (const table of TABLES) await pull(db, remote, userId, table, false)
}

export async function pendingCount(db: HoursDb): Promise<number> {
  const counts = await Promise.all(
    TABLES.map((table) => db.rows(table).where('dirty').equals(1).count()),
  )
  return counts.reduce((total, count) => total + count, 0)
}

export class OtherAccountError extends Error {
  constructor() {
    super('This device holds the data of another account')
  }
}

/** Keeps what is on this device after its account is gone, as if there had never been one. */
export async function unlink(db: HoursDb): Promise<void> {
  await db.transaction('rw', [...TABLES.map((table) => db.rows(table)), db.meta], async () => {
    for (const table of TABLES) await db.rows(table).toCollection().modify({ dirty: 1 })
    await db.meta.bulkDelete([
      'userId',
      'firstSyncDone',
      ...TABLES.map((table) => `cursor:${table}`),
    ])
  })
}
