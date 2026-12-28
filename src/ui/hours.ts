import { liveQuery } from 'dexie'
import { computed, ref, shallowRef } from 'vue'
import { HoursDb } from '@/data/db'
import {
  changeSettings,
  readAll,
  removePeriod,
  removeTerms,
  replaceAll,
  saveDays,
  savePeriod,
  saveTerms,
  type DayChange,
} from '@/data/repo'
import type { Snapshot } from '@/data/schema'
import { eachDay, localDate } from '@/domain/dates'
import { payOf, statusOf } from '@/domain/describe'
import type { DayState, EditContext } from '@/domain/edit'
import { holidayOn } from '@/domain/holidays'
import { addPay, termsOn } from '@/domain/pay'
import { periodFor } from '@/domain/periods'
import { isScheduled, usualOf, usualShift } from '@/domain/schedule'
import { estimateTaxes } from '@/domain/taxes'
import type { Entry, IsoDate, Period, Settings, Terms } from '@/domain/types'

/** The app's only copy of the data: a mirror of the database, refreshed on every change. */
export const db = new HoursDb()

const EMPTY: Snapshot = { days: [], entries: [], terms: [], periods: [], settings: null }

/** What a new person starts from. Everything can be changed in the first steps and in Ajustes. */
export const DEFAULT_SETTINGS: Settings = {
  winterStart: 540,
  winterEnd: 1080,
  summerStart: 480,
  summerEnd: 1020,
  weekdays: [1, 2, 3, 4, 5],
  otherDeductions: 0,
  showTaxes: false,
}

/** The first terms also cover every day before them. */
export const FROM_THE_START: IsoDate = '1970-01-01'

const DEFAULT_TERMS: Terms = {
  from: FROM_THE_START,
  hourly: 0,
  double: 0,
  lunch: 60,
  breaks: 30,
  dispo: 20,
}

const data = shallowRef<Snapshot>(EMPTY)
const loaded = ref(false)
const failed = ref(false)
const today = ref(localDate(new Date()))

let started: Promise<void> | undefined

/** Opens the database and keeps the screens up to date with it, also when another tab changes it. */
export function startHours(): Promise<void> {
  started ??= new Promise((resolve) => {
    liveQuery(() => readAll(db)).subscribe({
      next(snapshot) {
        data.value = snapshot
        loaded.value = true
        resolve()
      },
      error(error) {
        console.error(error)
        failed.value = true
        resolve()
      },
    })
    const checkDate = () => (today.value = localDate(new Date()))
    setInterval(checkDate, 30_000)
    document.addEventListener('visibilitychange', checkDate)
  })
  return started
}

/** Waits until what was just saved is on screen, so the next change starts from it. */
async function refresh() {
  data.value = await readAll(db)
}

const settings = computed(() => data.value.settings ?? DEFAULT_SETTINGS)
const terms = computed(() => data.value.terms)
const periods = computed(() => data.value.periods)
const ready = computed(() => data.value.settings !== null && data.value.terms.length > 0)

const entriesByDate = computed(() => {
  const map = new Map<IsoDate, Entry[]>()
  for (const entry of data.value.entries) {
    const list = map.get(entry.date)
    if (list) list.push(entry)
    else map.set(entry.date, [entry])
  }
  for (const list of map.values()) list.sort((a, b) => a.start - b.start)
  return map
})
const daysByDate = computed(() => new Map(data.value.days.map((day) => [day.date, day])))

const stateOf = (date: IsoDate): DayState => ({
  day: daysByDate.value.get(date) ?? null,
  entries: entriesByDate.value.get(date) ?? [],
})
const termsFor = (date: IsoDate) => termsOn(date, terms.value) ?? DEFAULT_TERMS

/** The shift that date has when nothing changes it, or null when it is a day off. */
function usualShiftOf({ day }: DayState, date: IsoDate) {
  if (day) return day.scheduled ? usualOf(day) : null
  return isScheduled(date, settings.value) ? usualShift(date, settings.value) : null
}

/** Everything a screen needs to show about one date. */
export function dayOf(date: IsoDate) {
  const state = stateOf(date)
  return {
    date,
    state,
    status: statusOf(state, date, today.value, settings.value),
    pay: payOf(state, termsFor(date)),
    usual: usualShiftOf(state, date),
    /** The name of the public holiday on that date, if there is one. */
    holiday: holidayOn(date),
  }
}
export type DayView = ReturnType<typeof dayOf>

export const contextOf = (date: IsoDate): EditContext => ({
  date,
  settings: settings.value,
  terms: termsFor(date),
  newId: () => crypto.randomUUID(),
})

/** The days, the total and the estimated deposit of a fortnight. */
export function fortnightOf(period: Period) {
  const days = eachDay(period.from, period.to).map(dayOf)
  const pay = addPay(days.flatMap((day) => (day.pay ? [day.pay] : [])))
  return { days, pay, taxes: estimateTaxes(pay, period.payDate, settings.value.otherDeductions) }
}

/** Meetings are counted by calendar month, whatever the fortnight is. */
export function meetingsIn(month: string) {
  const days = data.value.days
    .filter(({ date }) => date.startsWith(month))
    .map(({ date }) => dayOf(date))
  const pay = addPay(days.flatMap((day) => (day.pay ? [day.pay] : [])))
  const last = days
    .filter((day) => day.pay?.meetings)
    .map(({ date }) => date)
    .sort()
    .at(-1)
  return { count: pay.meetings, minutes: pay.meetingMinutes, last }
}

export function useHours() {
  return {
    loaded,
    failed,
    ready,
    today,
    data,
    settings,
    terms,
    periods,
    periodOf: (date: IsoDate) => periodFor(date, periods.value),

    /** Saves some days together and gives back how to undo all of them. */
    async saveDays(changes: DayChange[]) {
      const before = changes.map(({ date }) => ({ date, state: stateOf(date) }))
      await saveDays(db, changes)
      await refresh()
      return async () => {
        await saveDays(db, before)
        await refresh()
      }
    },
    async saveSettings(changes: Partial<Settings>) {
      await changeSettings(db, changes, DEFAULT_SETTINGS)
      await refresh()
    },
    async saveTerms(next: Terms) {
      await saveTerms(db, next)
      await refresh()
    },
    /** Uses the same terms for every day, past ones included. */
    async replaceTerms(next: Terms) {
      for (const { from } of terms.value) if (from !== FROM_THE_START) await removeTerms(db, from)
      await saveTerms(db, { ...next, from: FROM_THE_START })
      await refresh()
    },
    async removeTerms(from: IsoDate) {
      await removeTerms(db, from)
      await refresh()
    },
    async savePeriod(period: Period, replacing?: IsoDate) {
      await savePeriod(db, period, replacing)
      await refresh()
    },
    async removePeriod(period: Period) {
      await removePeriod(db, period.from)
      await refresh()
    },
    async replaceAll(snapshot: Snapshot) {
      await replaceAll(db, snapshot)
      await refresh()
    },
    refresh,
  }
}
