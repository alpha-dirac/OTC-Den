import { describe, expect, it } from 'vitest'
import { bnbWeiForUsdt, effectiveRate, formatBnb, formatPrice, parsePrice, usdtMicroForBnbWei } from './pricing'

const P = 600n * 10n ** 8n // 600 USDT per BNB

describe('parsePrice', () => {
  it('parses strings and numbers', () => {
    expect(parsePrice('612.34000000')).toBe(61234000000n)
    expect(parsePrice(612.34)).toBe(61234000000n)
    expect(parsePrice('1')).toBe(100000000n)
  })
  it.each(['', 'abc', '-1', '0', '0.0', '1e5', NaN, Infinity])('rejects %j', (v) => expect(parsePrice(v as never)).toBeNull())
})

describe('bnbWeiForUsdt', () => {
  it('100 USDT @ 600 with 1% spread = 0.168 BNB (rounded up to 6dp)', () => {
    // 100 / (600*0.99) = 0.168350168... -> 0.168351
    expect(bnbWeiForUsdt(100n, P, 100n)).toBe(168351n * 10n ** 12n)
    expect(formatBnb(bnbWeiForUsdt(100n, P, 100n))).toBe('0.168351')
  })
  it('never under-collects: value of BNB at quote >= USDT owed', () => {
    for (const usdt of [1n, 50n, 100n, 999n, 5000n, 123456n]) {
      for (const price of [P, 123456789n, 98765432100n]) {
        for (const spread of [0n, 100n, 500n]) {
          const wei = bnbWeiForUsdt(usdt, price, spread)
          expect(usdtMicroForBnbWei(wei, price, spread)).toBeGreaterThanOrEqual(usdt * 1_000_000n)
        }
      }
    }
  })
  it('is a multiple of 1e12 wei (6 decimals) and monotonic', () => {
    let prev = 0n
    for (let u = 1n; u < 200n; u++) {
      const w = bnbWeiForUsdt(u, P, 100n)
      expect(w % 10n ** 12n).toBe(0n)
      expect(w).toBeGreaterThanOrEqual(prev)
      prev = w
    }
  })
  it('returns 0 for invalid inputs', () => {
    expect(bnbWeiForUsdt(0n, P, 100n)).toBe(0n)
    expect(bnbWeiForUsdt(10n, 0n, 100n)).toBe(0n)
    expect(bnbWeiForUsdt(10n, P, 10_000n)).toBe(0n)
  })
})

describe('display helpers', () => {
  it('effective rate and price formatting', () => {
    expect(effectiveRate(P, 100n)).toBeCloseTo(594, 6)
    expect(formatPrice(61234000000n)).toBe('612.34')
    expect(formatBnb(10n ** 18n)).toBe('1.000000')
  })
})
