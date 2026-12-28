import { describe, expect, it } from 'vitest'
import { estimateTaxes } from '@/domain/taxes'
import { contextFor, designFortnight, terms } from './fixtures'

/** An invented rate high enough to pay income tax: RD$400 an hour. */
const higher = { ...terms, hourly: 400_00, double: 800_00 }
const { total } = designFortnight({ terms: higher })

describe('estimado de AFP, seguro e impuestos', () => {
  it('no cobra impuesto por debajo de lo exento', () => {
    const { total: small } = designFortnight()
    // 70 h 35 min at RD$240 = 16,940. AFP and SFS leave out the 4 hours paid double.
    expect(estimateTaxes(small, '2026-12-28', 0)).toMatchObject({ afp: 486_18, sfs: 514_98 })
    expect(estimateTaxes(small, '2027-01-11', 0).isr).toBe(0)
  })

  it('usa la escala de 2026 para lo que se cobra en 2026', () => {
    // Earned 31,433.33. Base 28,233.33: AFP 810.30 and SFS 858.29.
    // (31,433.33 − 1,668.59) × 26 = 773,883.24 → (31,216 + 20 % of 149,554.24) / 26 = 2,351.03
    expect(estimateTaxes(total, '2026-12-28', 0)).toEqual({
      afp: 810_30,
      sfs: 858_29,
      isr: 2_351_03,
      other: 0,
      deposit: 27_413_71,
    })
  })

  it('usa la escala de 2027 desde el 1 de enero', () => {
    // (30,750 + 20 % of 88,883.24) / 26 = 1,866.41
    expect(estimateTaxes(total, '2027-01-01', 500_00)).toMatchObject({
      isr: 1_866_41,
      other: 500_00,
      deposit: 27_398_33,
    })
  })

  it('respeta los topes de AFP y SFS', () => {
    const { total: huge } = designFortnight({
      terms: { ...terms, hourly: 9_000_00, double: 18_000_00 },
    })
    const { afp, sfs } = estimateTaxes(huge, '2026-12-28', 0)
    expect(afp).toBe(Math.round((464_460 * 12 * 2.87) / 26))
    expect(sfs).toBe(Math.round((232_230 * 12 * 3.04) / 26))
  })

  it('nunca deja un depósito negativo', () => {
    const { total: small } = designFortnight({ terms: contextFor('2026-12-17').terms })
    expect(estimateTaxes(small, '2026-12-28', 99_999_00).deposit).toBe(0)
  })
})
