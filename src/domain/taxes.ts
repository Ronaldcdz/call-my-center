import { divideRound, toCents } from './money'
import type { Pay } from './pay'
import type { IsoDate } from './types'

/**
 * Estimate of what is taken from a paycheck in the Dominican Republic. Sources in docs/plan.md,
 * "AFP, SFS e ISR". Money is in cents.
 */
const PAYDAYS_A_YEAR = 26

/** Rates in hundredths of a percent, monthly caps in cents, in force since 2026-02-01. */
const AFP = { rate: 287, monthlyCap: 464_460_00 }
const SFS = { rate: 304, monthlyCap: 232_230_00 }

interface Bracket {
  over: number
  base: number
  percent: number
}

/** Yearly income tax brackets, highest first. */
const BRACKETS_2026: Bracket[] = [
  { over: 867_123_00, base: 79_776_00, percent: 25 },
  { over: 624_329_00, base: 31_216_00, percent: 20 },
  { over: 416_220_00, base: 0, percent: 15 },
]
const BRACKETS_2027: Bracket[] = [
  { over: 4_800_000_00, base: 1_048_250_00, percent: 27 },
  { over: 910_000_00, base: 75_750_00, percent: 25 },
  { over: 685_000_00, base: 30_750_00, percent: 20 },
  { over: 480_000_00, base: 0, percent: 15 },
]

export interface Taxes {
  afp: number
  sfs: number
  isr: number
  other: number
  deposit: number
}

function contribution(base: number, { rate, monthlyCap }: typeof AFP): number {
  const cap = Math.floor((monthlyCap * 12) / PAYDAYS_A_YEAR)
  return divideRound(Math.min(base, cap) * rate, 10_000)
}

function incomeTax(taxable: number, payDate: IsoDate): number {
  const brackets = payDate >= '2027-01-01' ? BRACKETS_2027 : BRACKETS_2026
  const yearly = taxable * PAYDAYS_A_YEAR
  const bracket = brackets.find(({ over }) => yearly > over)
  if (!bracket) return 0
  return divideRound(
    bracket.base * 100 + (yearly - bracket.over) * bracket.percent,
    100 * PAYDAYS_A_YEAR,
  )
}

/** AFP and SFS leave out overtime and double pay; the income tax is on everything earned. */
export function estimateTaxes(pay: Pay, payDate: IsoDate, other: number): Taxes {
  const { regular, holidayOff, vacation } = pay.byBucket
  const base = toCents(regular + holidayOff + vacation)
  const earned = toCents(pay.net)
  const afp = contribution(base, AFP)
  const sfs = contribution(base, SFS)
  const isr = incomeTax(earned - afp - sfs, payDate)
  return { afp, sfs, isr, other, deposit: Math.max(0, earned - afp - sfs - isr - other) }
}
