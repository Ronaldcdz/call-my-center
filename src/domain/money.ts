/** Division that sends an exact half to the even number, so halves do not add up to one side. */
export function divideRound(value: number, by: number): number {
  const quotient = Math.floor(value / by)
  const twice = (value - quotient * by) * 2
  if (twice === by) return quotient % 2 === 0 ? quotient : quotient + 1
  return twice > by ? quotient + 1 : quotient
}

/** Turns cents × minutes (see `Pay.gross`) into cents. */
export const toCents = (money: number) => divideRound(money, 60)
