import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { backupName, makeBackup, readBackup } from '@/data/backup'
import { HoursDb } from '@/data/db'
import {
  changeSettings,
  forgetAll,
  readAll,
  removePeriod,
  replaceAll,
  saveDay,
  savePeriod,
  saveSettings,
  saveTerms,
} from '@/data/repo'
import { payOf } from '@/domain/describe'
import { removeFromDay } from '@/domain/edit'
import { addPay } from '@/domain/pay'
import type { Snapshot } from '@/data/schema'
import { designFortnight, settings, terms } from './fixtures'

let count = 0
let db: HoursDb
beforeEach(() => {
  db = new HoursDb(`test-${++count}`)
})

const { days, total } = designFortnight()

async function fill(target: HoursDb) {
  await saveSettings(target, settings)
  await saveTerms(target, terms)
  await savePeriod(target, { from: '2026-12-05', to: '2026-12-18', payDate: '2026-12-28' })
  for (const { date, state } of days) await saveDay(target, date, state)
}

const totalOf = (data: Snapshot) =>
  addPay(
    data.days.map((day) =>
      payOf(
        { day, entries: data.entries.filter(({ date }) => date === day.date) },
        data.terms[0]!,
      )!,
    ),
  )

describe('guardar', () => {
  it('dos cambios seguidos en los ajustes no se pisan', async () => {
    await fill(db)
    await Promise.all([
      changeSettings(db, { otherDeductions: 500_00 }, settings),
      changeSettings(db, { weekdays: [1, 2, 3, 4, 5, 6] }, settings),
    ])
    expect((await readAll(db)).settings).toMatchObject({
      otherDeductions: 500_00,
      weekdays: [1, 2, 3, 4, 5, 6],
    })
  })

  it('cambiar el horario no toca lo que ya pagan los días anotados', async () => {
    await fill(db)
    await saveSettings(db, { ...settings, winterStart: 600, weekdays: [1, 2] })
    expect(totalOf(await readAll(db))).toEqual(total)
  })

  it('lo guardado da el mismo total', async () => {
    await fill(db)
    expect(totalOf(await readAll(db))).toEqual(total)
  })

  it('solo toca lo que cambió, y lo quitado queda marcado para los otros equipos', async () => {
    const { date, state } = days[1]!
    await saveDay(db, date, state)
    const before = await db.entries.toArray()
    const target = state.entries[0]!.id
    await saveDay(db, date, removeFromDay(state, target))
    const after = await db.entries.toArray()
    expect(after.find(({ id }) => id === target)).toMatchObject({ deleted: 1, dirty: 1 })
    expect(after.filter(({ id }) => id !== target)).toEqual(
      before.filter(({ id }) => id !== target),
    )
    expect((await readAll(db)).entries).toHaveLength(state.entries.length - 1)
  })

  it('cada cambio lleva una hora posterior, aunque el reloj se atrase', async () => {
    await db.setMeta('lastStamp', Date.now() + 60_000)
    const last = (await db.getMeta<number>('lastStamp'))!
    await saveTerms(db, terms)
    expect((await db.terms.toArray())[0]!.updatedAt).toBe(last + 1)
  })

  it('no guarda datos imposibles', async () => {
    const { state } = days[1]!
    await expect(
      saveDay(db, '2026-12-07', { ...state, day: { ...state.day!, start: 900, end: 800 } }),
    ).rejects.toThrow()
    expect((await readAll(db)).days).toEqual([])
  })

  it('cambiar el primer día de una quincena no deja la vieja', async () => {
    const period = { from: '2026-12-05', to: '2026-12-18', payDate: '2026-12-28' }
    await savePeriod(db, period)
    await savePeriod(db, { ...period, from: '2026-12-04' }, period.from)
    expect((await readAll(db)).periods.map(({ from }) => from)).toEqual(['2026-12-04'])
    await removePeriod(db, '2026-12-04')
    expect((await readAll(db)).periods).toEqual([])
  })
})

describe('copias', () => {
  it('restaurar en un navegador vacío deja los mismos totales', async () => {
    await fill(db)
    const data = await readAll(db)
    const copy = readBackup(makeBackup(data, new Date(2026, 11, 17)))
    if (!copy.ok) throw new Error(copy.problem)
    const other = new HoursDb(`test-${++count}`)
    await replaceAll(other, copy.data)
    expect(await readAll(other)).toEqual(data)
    expect(totalOf(await readAll(other))).toEqual(total)
  })

  it('restaurar reemplaza lo que había', async () => {
    await fill(db)
    const small: Snapshot = { ...(await readAll(db)), days: [days[0]!.state.day!], entries: [] }
    await saveDay(db, '2026-12-21', {
      ...days[1]!.state,
      day: { ...days[1]!.state.day!, date: '2026-12-21' },
      entries: [],
    })
    await replaceAll(db, small)
    expect(await readAll(db)).toEqual(small)
  })

  it('rechaza archivos que no sirven y explica por qué', () => {
    const problem = (text: string) => {
      const result = readBackup(text)
      return result.ok ? null : result.problem
    }
    expect(problem('hola')).toMatch(/no es una copia/)
    expect(problem('{"app":"otra"}')).toMatch(/no es una copia/)
    const empty = { days: [], entries: [], terms: [], periods: [], settings: null }
    const copy = JSON.parse(makeBackup(empty, new Date()))
    expect(problem(JSON.stringify({ ...copy, version: 99 }))).toMatch(/más nueva/)
    expect(
      problem(JSON.stringify({ ...copy, data: { ...empty, days: [{ date: '2026-02-31' }] } })),
    ).toMatch(/dañada/)
    expect(problem(JSON.stringify(copy))).toBeNull()
  })

  it('el nombre lleva la fecha', () => {
    expect(backupName(new Date(2026, 11, 17))).toBe('call-my-center-2026-12-17.json')
  })

  it('olvidar deja el equipo vacío', async () => {
    await fill(db)
    await forgetAll(db)
    expect((await readAll(db)).days).toEqual([])
    expect(await db.entries.count()).toBe(0)
  })
})
