import { describe, expect, it } from 'vitest'
import { fetchPrice, type PriceSource } from './priceSources'

const mk = (name: string): PriceSource => ({ name, url: `https://${name}.test/p`, parse: (j) => (j as { p: string }).p })
const fakeFetch = (table: Record<string, string | 'fail'>) =>
  (async (url: string) => {
    const name = new URL(url).hostname.split('.')[0]
    const v = table[name]
    if (v === 'fail') return new Response('nope', { status: 500 })
    return new Response(JSON.stringify({ p: v }), { status: 200 })
  }) as unknown as typeof fetch

describe('fetchPrice', () => {
  const S = [mk('a'), mk('b'), mk('c')]

  it('takes the median of three', async () => {
    const r = await fetchPrice(fakeFetch({ a: '600', b: '602', c: '601' }), S)
    expect(r.price).toBe(601n * 10n ** 8n)
    expect(r.sources).toEqual(['a', 'b', 'c'])
  })
  it('averages the middle two when only two respond', async () => {
    const r = await fetchPrice(fakeFetch({ a: '600', b: '602', c: 'fail' }), S)
    expect(r.price).toBe(601n * 10n ** 8n)
    expect(r.sources).toEqual(['a', 'b'])
  })
  it('works with a single source', async () => {
    const r = await fetchPrice(fakeFetch({ a: 'fail', b: '600', c: 'fail' }), S)
    expect(r.price).toBe(600n * 10n ** 8n)
  })
  it('throws when all fail', async () => {
    await expect(fetchPrice(fakeFetch({ a: 'fail', b: 'fail', c: 'fail' }), S)).rejects.toThrow('price_unavailable')
  })
  it('refuses to quote when sources disagree by more than 1.5%', async () => {
    await expect(fetchPrice(fakeFetch({ a: '600', b: '620', c: '601' }), S)).rejects.toThrow('price_disagree')
  })
  it('ignores garbage payloads', async () => {
    const r = await fetchPrice(fakeFetch({ a: 'oops', b: '600', c: '0' }), S)
    expect(r.sources).toEqual(['b'])
  })
})
