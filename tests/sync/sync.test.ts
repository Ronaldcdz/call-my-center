import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { HoursDb, TABLES } from '@/data/db'
import {
  forgetAll,
  readAll,
  removePeriod,
  saveDay,
  savePeriod,
  saveSettings,
  saveTerms,
} from '@/data/repo'
import { removeFromDay, type DayState } from '@/domain/edit'
import { OtherAccountError, pendingCount, syncOnce, UnlinkedError } from '@/sync/engine'
import { supabaseRemote, type Remote } from '@/sync/remote'
import { anonymous, createUser, userExists, type TestUser } from '../local-supabase'
import {
  contextFor,
  designFortnight,
  draft,
  settings,
  terms,
  usualLunch,
  write,
} from '../unit/fixtures'

let count = 0
const newDevice = () => new HoursDb(`sync-${++count}`)
const date = '2026-12-17'
const context = contextFor(date)
const ordinary = write(context, [draft('dispo', '9:00', '18:00', { dispo: 20 })])
const { days } = designFortnight()

async function fill(db: HoursDb) {
  await saveSettings(db, settings)
  await saveTerms(db, terms)
  await savePeriod(db, { from: '2026-12-05', to: '2026-12-18', payDate: '2026-12-28' })
  for (const day of days) await saveDay(db, day.date, day.state)
}

const sync = (db: HoursDb, user: TestUser) => syncOnce(db, supabaseRemote(user.client), user.id)
const stateOf = async (db: HoursDb, on = date): Promise<DayState> => {
  const all = await readAll(db)
  return {
    day: all.days.find((day) => day.date === on) ?? null,
    entries: all.entries.filter((entry) => entry.date === on),
  }
}

/** The same content whatever order each device received it in. */
const sorted = async (db: HoursDb) => {
  const all = await readAll(db)
  const byKey = (a: object, b: object) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)
  return {
    ...all,
    days: all.days.sort(byKey),
    entries: all.entries.sort(byKey),
    terms: all.terms.sort(byKey),
    periods: all.periods.sort(byKey),
  }
}

describe('sincronizar', () => {
  it('la primera vez sube lo guardado, y otro equipo lo recibe igual', async () => {
    const user = await createUser()
    const [phone, computer] = [newDevice(), newDevice()]
    await fill(phone)
    const before = await sorted(phone)
    await sync(phone, user)
    expect(await sorted(phone)).toEqual(before)
    expect(await pendingCount(phone)).toBe(0)
    await sync(computer, user)
    expect(await sorted(computer)).toEqual(before)
  })

  it('repetir no duplica ni cambia nada', async () => {
    const user = await createUser()
    const phone = newDevice()
    await fill(phone)
    await sync(phone, user)
    const before = await sorted(phone)
    await sync(phone, user)
    await sync(phone, user)
    expect(await sorted(phone)).toEqual(before)
    const { count: rows } = await user.client
      .from('entries')
      .select('*', { count: 'exact', head: true })
    expect(rows).toBe(before.entries.length)
  })

  it('el mismo día anotado en dos equipos sin cuenta no queda con dos lunch', async () => {
    const user = await createUser()
    const [phone, computer] = [newDevice(), newDevice()]
    await saveDay(phone, date, ordinary)
    await saveDay(computer, date, ordinary)
    await sync(phone, user)
    await sync(computer, user)
    await sync(phone, user)
    expect((await stateOf(phone)).entries).toHaveLength(3)
    expect(await sorted(phone)).toEqual(await sorted(computer))
  })

  it('dos equipos sin internet que cambian el mismo día terminan con los dos cambios', async () => {
    const user = await createUser()
    const [phone, computer] = [newDevice(), newDevice()]
    await saveDay(phone, date, ordinary)
    await sync(phone, user)
    await sync(computer, user)

    await saveDay(
      phone,
      date,
      write(context, [draft('lunch', '13:30', '14:40', usualLunch(date))], await stateOf(phone)),
    )
    await saveDay(
      computer,
      date,
      write(
        context,
        [draft('meeting', '15:00', '15:30'), draft('note', '10:00', '11:00', { note: 'Hola' })],
        await stateOf(computer),
      ),
    )
    await sync(phone, user)
    await sync(computer, user)
    await sync(phone, user)

    const { entries } = await stateOf(phone)
    expect(entries.find(({ kind }) => kind === 'lunch')).toMatchObject({ end: 880 })
    expect(entries.map(({ kind }) => kind).sort()).toEqual([
      'break',
      'break',
      'lunch',
      'meeting',
      'note',
    ])
    expect(await sorted(phone)).toEqual(await sorted(computer))
  })

  it('si los dos cambian lo mismo, gana el último cambio en los dos', async () => {
    const user = await createUser()
    const [phone, computer] = [newDevice(), newDevice()]
    await saveDay(phone, date, ordinary)
    await sync(phone, user)
    await sync(computer, user)
    const lunch = (to: string) => [draft('lunch', '13:30', to, usualLunch(date))]
    await saveDay(phone, date, write(context, lunch('14:40'), ordinary))
    await new Promise((resolve) => setTimeout(resolve, 5))
    await saveDay(computer, date, write(context, lunch('14:50'), ordinary))
    // The later change arrives first: the older one must not take its place.
    await sync(computer, user)
    await sync(phone, user)
    for (const device of [phone, computer])
      expect((await stateOf(device)).entries.find(({ kind }) => kind === 'lunch')!.end).toBe(890)
  })

  it('lo borrado en un equipo se borra en el otro', async () => {
    const user = await createUser()
    const [phone, computer] = [newDevice(), newDevice()]
    await fill(phone)
    await sync(phone, user)
    await sync(computer, user)
    const state = await stateOf(phone)
    await saveDay(phone, date, removeFromDay(state, 'day'))
    await removePeriod(phone, '2026-12-05')
    await sync(phone, user)
    await sync(computer, user)
    expect(await stateOf(computer)).toMatchObject({ day: null, entries: [{ kind: 'note' }] })
    expect((await readAll(computer)).periods).toEqual([])
  })

  it('un equipo recién configurado no pisa los ajustes de la cuenta, y sí aporta sus días', async () => {
    const user = await createUser()
    const [phone, computer] = [newDevice(), newDevice()]
    await saveSettings(phone, settings)
    await saveTerms(phone, terms)
    await sync(phone, user)
    await saveSettings(computer, { ...settings, winterStart: 600 })
    await saveTerms(computer, { ...terms, hourly: 1 })
    await saveDay(computer, date, ordinary)
    await sync(computer, user)
    await sync(phone, user)
    for (const device of [phone, computer]) {
      const all = await readAll(device)
      expect(all.settings).toEqual(settings)
      expect(all.terms).toEqual([terms])
      expect(all.days).toHaveLength(1)
    }
  })

  it('al entrar, las tarifas y fechas de la cuenta reemplazan las del equipo aunque empiecen otro día', async () => {
    const user = await createUser()
    const [phone, computer] = [newDevice(), newDevice()]
    await fill(phone)
    await sync(phone, user)
    await saveSettings(computer, settings)
    await saveTerms(computer, { ...terms, from: '2026-12-01', hourly: 1 })
    await savePeriod(computer, { from: '2026-12-01', to: '2026-12-15', payDate: '2026-12-20' })
    await sync(computer, user)
    await sync(phone, user)
    for (const db of [phone, computer]) {
      const { terms: rates, periods } = await readAll(db)
      expect(rates).toEqual([terms])
      expect(periods.map(({ from }) => from)).toEqual(['2026-12-05'])
    }
    expect(await pendingCount(computer)).toBe(0)
  })

  it('escribir en un día que otro equipo borró antes lo trae de vuelta completo', async () => {
    const user = await createUser()
    const [phone, computer] = [newDevice(), newDevice()]
    await saveDay(phone, date, ordinary)
    await sync(phone, user)
    await sync(computer, user)
    await saveDay(phone, date, { day: null, entries: [] })
    const wrote = write(context, [draft('meeting', '15:00', '15:30')], ordinary)
    await saveDay(computer, date, wrote)
    await sync(phone, user)
    await sync(computer, user)
    await sync(phone, user)
    for (const db of [phone, computer]) {
      const state = await stateOf(db)
      expect(state.day).toEqual(wrote.day)
      expect(state.entries.map(({ kind }) => kind).sort()).toEqual([
        'break',
        'break',
        'lunch',
        'meeting',
      ])
    }
  })

  it('si se borra y se escribe en el mismo instante, no se pierde lo escrito', async () => {
    const user = await createUser()
    const [phone, computer] = [newDevice(), newDevice()]
    await saveDay(phone, date, ordinary)
    await sync(phone, user)
    await sync(computer, user)
    const wrote = write(context, [draft('meeting', '15:00', '15:30')], ordinary)
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000)
    await saveDay(phone, date, { day: null, entries: [] })
    await saveDay(computer, date, wrote)
    clock.mockRestore()
    await sync(phone, user)
    await sync(computer, user)
    await sync(phone, user)
    for (const db of [phone, computer]) {
      const state = await stateOf(db)
      expect(state.day).toEqual(wrote.day)
      expect(state.entries).toHaveLength(4)
    }
  })

  it('borrar un día después de que otro equipo escribió en él no deja nada suelto', async () => {
    const user = await createUser()
    const [phone, computer] = [newDevice(), newDevice()]
    await saveDay(phone, date, ordinary)
    await sync(phone, user)
    await sync(computer, user)
    await saveDay(computer, date, write(context, [draft('meeting', '15:00', '15:30')], ordinary))
    await new Promise((resolve) => setTimeout(resolve, 5))
    await saveDay(phone, date, { day: null, entries: [] })
    await sync(phone, user)
    await sync(computer, user)
    await sync(phone, user)
    for (const db of [phone, computer])
      expect(await stateOf(db)).toEqual({ day: null, entries: [] })
  })

  it('salir mientras se sincroniza no deja datos de la cuenta en el equipo', async () => {
    const user = await createUser()
    const [phone, computer] = [newDevice(), newDevice()]
    await fill(phone)
    await sync(phone, user)
    const real = supabaseRemote(user.client)
    const slow: Remote = {
      push: real.push,
      async pull(table, seq) {
        const changes = await real.pull(table, seq)
        if (table === 'entries') await forgetAll(computer)
        return changes
      },
    }
    await expect(syncOnce(computer, slow, user.id)).rejects.toBeInstanceOf(UnlinkedError)
    for (const table of TABLES) expect(await computer.rows(table).count()).toBe(0)
    expect(await computer.meta.count()).toBe(0)
  })

  it('si se corta a la mitad, lo que falta se manda después', async () => {
    const user = await createUser()
    const phone = newDevice()
    await fill(phone)
    const real = supabaseRemote(user.client)
    const broken: Remote = {
      pull: real.pull,
      push: (table, rows) =>
        table === 'entries' ? Promise.reject(new Error('sin internet')) : real.push(table, rows),
    }
    await expect(syncOnce(phone, broken, user.id)).rejects.toThrow('sin internet')
    expect(await pendingCount(phone)).toBeGreaterThan(0)
    await sync(phone, user)
    expect(await pendingCount(phone)).toBe(0)
    const computer = newDevice()
    await sync(computer, user)
    expect(await sorted(computer)).toEqual(await sorted(phone))
  })

  it('un cambio hecho mientras se envía no se pierde', async () => {
    const user = await createUser()
    const phone = newDevice()
    await saveTerms(phone, terms)
    const real = supabaseRemote(user.client)
    await syncOnce(
      phone,
      {
        pull: real.pull,
        async push(table, rows) {
          await real.push(table, rows)
          if (table === 'terms') await saveTerms(phone, { ...terms, lunch: 45 })
        },
      },
      user.id,
    )
    expect(await pendingCount(phone)).toBe(1)
    await sync(phone, user)
    const computer = newDevice()
    await sync(computer, user)
    expect((await readAll(computer)).terms[0]!.lunch).toBe(45)
  })

  it('trae todo aunque haya más de una página', async () => {
    const user = await createUser()
    const [phone, computer] = [newDevice(), newDevice()]
    const entries = Array.from({ length: 1_100 }, (_, i) => ({
      ...ordinary.entries[0]!,
      id: `note-${i}`,
      kind: 'note' as const,
      note: `${i}`,
    }))
    await saveDay(phone, date, { day: ordinary.day, entries })
    await sync(phone, user)
    await sync(computer, user)
    expect((await readAll(computer)).entries).toHaveLength(1_100)
  })

  it('no mezcla los datos de otra cuenta en el mismo equipo', async () => {
    const [ana, eva] = [await createUser(), await createUser()]
    const phone = newDevice()
    await fill(phone)
    await sync(phone, ana)
    await expect(sync(phone, eva)).rejects.toThrow(OtherAccountError)
    expect((await eva.client.from('days').select()).data).toEqual([])
  })
})

describe('cada quien ve solo lo suyo', () => {
  it('una cuenta no puede leer ni cambiar los datos de otra', async () => {
    const [ana, eva] = [await createUser(), await createUser()]
    const phone = newDevice()
    await fill(phone)
    await sync(phone, ana)
    const before = await ana.client.from('days').select().order('date')
    expect(before.data!.length).toBeGreaterThan(0)

    for (const table of TABLES) {
      expect((await eva.client.from(table).select()).data).toEqual([])
      const changed = await eva.client
        .from(table)
        .update({ deleted: true, updated_at: Date.now() * 2 })
        .eq('user_id', ana.id)
        .select()
      expect(changed.data).toEqual([])
      const removed = await eva.client.from(table).delete().eq('user_id', ana.id)
      expect(removed.error).not.toBeNull()
    }
    const row = { ...before.data![0] }
    delete row.seq
    const planted = await eva.client.from('days').insert({ ...row, date: '2027-01-01' })
    expect(planted.error?.code).toBe('42501')
    const stolen = await eva.client.from('days').upsert({ ...row, updated_at: Date.now() * 2 })
    expect(stolen.error?.code).toBe('42501')
    expect((await ana.client.from('days').select().order('date')).data).toEqual(before.data)
  })

  it('sin cuenta no se puede leer, escribir ni borrar cuentas', async () => {
    const nobody = anonymous()
    for (const table of TABLES) expect((await nobody.from(table).select()).error).not.toBeNull()
    expect((await nobody.rpc('delete_my_account')).error).not.toBeNull()
  })

  it('borrar la cuenta se lleva sus datos y no toca los de nadie más', async () => {
    const [ana, eva] = [await createUser(), await createUser()]
    const [phone, computer] = [newDevice(), newDevice()]
    await fill(phone)
    await fill(computer)
    await sync(phone, ana)
    await sync(computer, eva)
    expect((await ana.client.rpc('delete_my_account')).error).toBeNull()
    expect(await userExists(ana.id)).toBe(false)
    expect(await userExists(eva.id)).toBe(true)
    expect((await ana.client.from('days').select()).data).toEqual([])
    expect((await eva.client.from('days').select()).data).toHaveLength(days.length)
  })
})
