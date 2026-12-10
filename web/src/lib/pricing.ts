/**
 * Pure bigint math. price = USDT per 1 BNB, scaled by 1e8. BNB amounts are in wei (1e18).
 * The BNB the buyer must send is rounded UP (to 6 decimals) so the quote never under-collects.
 */
export const PRICE_DECIMALS = 8
const SCALE = 10n ** 8n
const E18 = 10n ** 18n
export const BPS = 10_000n
const BNB_STEP = 10n ** 12n // 6 decimals

/** Parses a decimal string/number into a 1e8-scaled bigint. Returns null if invalid or <= 0. */
export function parsePrice(input: string | number): bigint | null {
  const s = typeof input === 'number' ? (Number.isFinite(input) ? input.toFixed(8) : '') : String(input).trim()
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  const [i, f = ''] = s.split('.')
  const v = BigInt(i) * SCALE + BigInt((f + '00000000').slice(0, 8))
  return v > 0n ? v : null
}

/** BNB (wei) required to buy `usdt` whole USDT at `price` with `spreadBps` taken off the rate. */
export function bnbWeiForUsdt(usdt: bigint, price: bigint, spreadBps: bigint): bigint {
  if (usdt <= 0n || price <= 0n || spreadBps >= BPS) return 0n
  const num = usdt * E18 * SCALE * BPS
  const den = price * (BPS - spreadBps)
  const wei = (num + den - 1n) / den
  return ((wei + BNB_STEP - 1n) / BNB_STEP) * BNB_STEP
}

/** USDT value (6-decimal fixed point) the buyer is owed for `wei` at the quote; rounds down. */
export function usdtMicroForBnbWei(wei: bigint, price: bigint, spreadBps: bigint): bigint {
  return (wei * price * (BPS - spreadBps) * 1_000_000n) / (E18 * SCALE * BPS)
}

/** Effective USDT per BNB after spread, for display only. */
export function effectiveRate(price: bigint, spreadBps: bigint): number {
  return Number(price * (BPS - spreadBps)) / Number(SCALE * BPS)
}

export function formatBnb(wei: bigint): string {
  const whole = wei / E18
  const frac = (wei % E18).toString().padStart(18, '0').slice(0, 6)
  return `${whole.toString()}.${frac}`
}

export function formatPrice(price: bigint, frac = 2): string {
  const whole = price / SCALE
  const f = (price % SCALE).toString().padStart(8, '0').slice(0, frac)
  return frac > 0 ? `${whole.toLocaleString('en-US')}.${f}` : whole.toLocaleString('en-US')
}
