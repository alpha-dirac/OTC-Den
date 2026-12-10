import { parsePrice } from './pricing'

export type PriceSource = { name: string; url: string; parse: (json: unknown) => string | number | undefined }

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/** Public, keyless endpoints. Binance "market data only" host, Coinbase spot, CoinGecko simple price. */
export const SOURCES: PriceSource[] = [
  {
    name: 'Binance',
    url: 'https://data-api.binance.vision/api/v3/ticker/price?symbol=BNBUSDT',
    parse: (j) => (j as Json)?.price,
  },
  {
    name: 'Coinbase',
    url: 'https://api.coinbase.com/v2/prices/BNB-USD/spot',
    parse: (j) => (j as Json)?.data?.amount,
  },
  {
    name: 'CoinGecko',
    url: 'https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=usd',
    parse: (j) => (j as Json)?.binancecoin?.usd,
  },
]

export const SOURCE_ORIGINS = SOURCES.map((s) => new URL(s.url).origin)

export type PriceResult = { price: bigint; sources: string[]; at: number }

/** Max allowed gap between the highest and lowest source, in bps. Beyond this we refuse to quote. */
export const MAX_DISAGREEMENT_BPS = 150n

/**
 * Fetches all sources in parallel, takes the median of the successes, and refuses to quote when the
 * sources disagree (a sign of a bad feed or a depeg). Throws 'price_unavailable' / 'price_disagree'.
 */
export async function fetchPrice(
  fetchFn: typeof fetch = fetch,
  sources: PriceSource[] = SOURCES,
  now: () => number = Date.now,
): Promise<PriceResult> {
  const settled = await Promise.allSettled(
    sources.map(async (s) => {
      const res = await fetchFn(s.url, { signal: AbortSignal.timeout(6000), headers: { accept: 'application/json' } })
      if (!res.ok) throw new Error(`${s.name} ${res.status}`)
      const p = parsePrice(s.parse(await res.json()) ?? '')
      if (p === null) throw new Error(`${s.name} bad payload`)
      return { name: s.name, price: p }
    }),
  )
  const ok = settled.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
  if (ok.length === 0) throw new Error('price_unavailable')

  const sorted = [...ok].sort((a, b) => (a.price < b.price ? -1 : a.price > b.price ? 1 : 0))
  const lo = sorted[0].price
  const hi = sorted[sorted.length - 1].price
  if (((hi - lo) * 10_000n) / lo > MAX_DISAGREEMENT_BPS) throw new Error('price_disagree')

  const mid = sorted.length % 2 === 1 ? sorted[(sorted.length - 1) / 2].price : (sorted[sorted.length / 2 - 1].price + sorted[sorted.length / 2].price) / 2n
  return { price: mid, sources: ok.map((o) => o.name), at: now() }
}

export function priceErrorMessage(e: unknown): string {
  const m = e instanceof Error ? e.message : ''
  if (m === 'price_disagree') return 'Price sources disagree right now, so quotes are paused for safety. Please try again in a few minutes.'
  return 'Could not load the live BNB price. Check your connection and try again.'
}
