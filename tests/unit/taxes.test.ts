import { describe, expect, it } from 'vitest'
import { estimateTaxes } from '@/domain/taxes'
import { contextFor, designFortnight, terms } from './fixtures'

/** An invented rate high enough to pay income tax: RD$400 an hour. */
const higher = { ...terms, hourly: 400_00, double: 800_00 }
const { total } = designFortnight({ terms: higher })

describe('estimado de AFP, seguro e impuestos', () => {
  it('no cobra impuesto por debajo de lo exento', () => {
    const { total: small } = designFortnight()
    // 70.5 h at RD$240 = 16,920. AFP and SFS leave out the 4 hours paid double.
    expect(estimateTaxes(small, '2026-12-28', 0)).toMatchObject({ afp: 485_60, sfs: 514_37 })
    expect(estimateTaxes(small, '2027-01-11', 0).isr).toBe(0)
  })

  it('usa la escala de 2026 para lo que se cobra en 2026', () => {
    // Earned 31,400. Base 28,200: AFP 809.34 and SFS 857.28.
    // (31,400 − 1,666.62) × 26 = 773,067.88 → (31,216 + 20 % of 148,738.88) / 26 = 2,344.76
    expect(estimateTaxes(total, '2026-12-28', 0)).toEqual({
      afp: 809_34,
      sfs: 857_28,
      isr: 2_344_76,
      other: 0,
      deposit: 27_388_62,
    })
  })

  it('usa la escala de 2027 desde el 1 de enero', () => {
    // (30,750 + 20 % of 88,067.88) / 26 = 1,860.14
    expect(estimateTaxes(total, '2027-01-01', 500_00)).toMatchObject({
      isr: 1_860_14,
      other: 500_00,
      deposit: 27_373_24,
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
