import { describe, expect, it } from 'vitest'
import { parseEnv } from './env'
import { newRef, REF_RE, submitPayloadSchema } from './orderSchema'

const ADDR = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'

describe('parseEnv', () => {
  it('applies defaults', () => {
    const e = parseEnv({ VITE_DEPOSIT_ADDRESS: ADDR })
    expect(e.amounts).toEqual([50, 100, 250, 500, 1000, 2500, 5000])
    expect(e.spreadBps).toBe(100)
    expect(e.quoteMinutes).toBe(15)
    expect(e.orderEndpoint).toBe('/api/orders')
  })
  it('parses, dedupes and sorts amounts', () => {
    expect(parseEnv({ VITE_DEPOSIT_ADDRESS: ADDR, VITE_AVAILABLE_USDT: '500, 100,100, 250' }).amounts).toEqual([100, 250, 500])
  })
  it('fails fast and lists every problem', () => {
    expect(() => parseEnv({ VITE_DEPOSIT_ADDRESS: '0x123', VITE_AVAILABLE_USDT: 'x', VITE_SPREAD_BPS: '9999' })).toThrow(
      /VITE_DEPOSIT_ADDRESS[\s\S]*VITE_AVAILABLE_USDT[\s\S]*VITE_SPREAD_BPS/,
    )
  })
})

describe('order schema', () => {
  const base = {
    ref: 'OD-7K3Q9Z', usdt: 100, bnbWei: '168351000000000000', priceScaled: '60000000000', spreadBps: 100,
    quotedAt: 1_700_000_000_000, expiresAt: 1_700_000_900_000, receiveAddress: ADDR, txHash: '0x' + 'ab'.repeat(32),
  }
  it('generates well-formed refs', () => {
    for (let i = 0; i < 200; i++) expect(newRef()).toMatch(REF_RE)
  })
  it('accepts a valid payload', () => expect(submitPayloadSchema.safeParse(base).success).toBe(true))
  it('rejects bad address, bad hash, unknown keys and filled honeypot', () => {
    expect(submitPayloadSchema.safeParse({ ...base, receiveAddress: '0x12' }).success).toBe(false)
    expect(submitPayloadSchema.safeParse({ ...base, txHash: '0x12' }).success).toBe(false)
    expect(submitPayloadSchema.safeParse({ ...base, extra: 1 }).success).toBe(false)
    expect(submitPayloadSchema.safeParse({ ...base, company: 'spam' }).success).toBe(false)
  })
})
