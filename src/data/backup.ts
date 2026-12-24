import { z } from 'zod'
import { localDate } from '@/domain/dates'
import { snapshotSchema, type Snapshot } from './schema'

const APP = 'call-my-center'
const VERSION = 1

const backupSchema = z.object({
  app: z.literal(APP),
  version: z.int().positive(),
  exportedAt: z.string(),
  data: z.unknown(),
})

export const backupName = (now: Date) => `call-my-center-${localDate(now)}.json`

export const makeBackup = (data: Snapshot, now: Date) =>
  JSON.stringify({ app: APP, version: VERSION, exportedAt: now.toISOString(), data }, null, 2)

export type ReadBackup = { ok: true; data: Snapshot } | { ok: false; problem: string }

/** Reads a copy, or says why it does not work. Nothing is changed until it is known to be whole. */
export function readBackup(text: string): ReadBackup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, problem: 'Ese archivo no es una copia de Call my center.' }
  }
  const backup = backupSchema.safeParse(raw)
  if (!backup.success)
    return { ok: false, problem: 'Ese archivo no es una copia de Call my center.' }
  if (backup.data.version > VERSION)
    return {
      ok: false,
      problem: 'Esa copia es de una versión más nueva. Actualiza la app primero.',
    }
  const data = snapshotSchema.safeParse(backup.data.data)
  return data.success
    ? { ok: true, data: data.data }
    : { ok: false, problem: 'La copia está dañada. No se cambió nada.' }
}
