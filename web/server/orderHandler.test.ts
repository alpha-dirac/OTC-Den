import { describe, expect, it } from 'vitest'
import { handleOrder } from './orderHandler'
import { bnbWeiForUsdt } from '../src/lib/pricing'

const PRICE = 600n * 10n ** 8n
const base = {
  ref: 'OD-7K3Q9Z', usdt: 100, bnbWei: bnbWeiForUsdt(100n, PRICE, 100n).toString(), priceScaled: PRICE.toString(), spreadBps: 100,
  quotedAt: 1_700_000_000_000, expiresAt: 1_700_000_900_000,
  receiveAddress: '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed', txHash: '0x' + 'ab'.repeat(32), contact: '@alice <b>',
}
const env = { TELEGRAM_BOT_TOKEN: 'T', TELEGRAM_CHAT_ID: '42', ALLOWED_ORIGIN: 'https://otc.test' }

function mkFetch(serverPrice: string | null, tg = true) {
  const calls: { url: string; body?: any }[] = [] // eslint-disable-line @typescript-eslint/no-explicit-any
  const f = (async (url: string, init?: RequestInit) => {
    if (url.includes('binance.vision')) return serverPrice ? new Response(JSON.stringify({ price: serverPrice })) : new Response('x', { status: 500 })
    calls.push({ url, body: JSON.parse(String(init?.body)) })
    return tg ? new Response('{}') : new Response('x', { status: 500 })
  }) as unknown as typeof fetch
  return { f, calls }
}
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://otc.test/api/orders', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://otc.test', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) })
const NOW = () => 1_700_000_300_000

describe('handleOrder', () => {
  it('forwards a valid order to Telegram with HTML-escaped user text', async () => {
    const { f, calls } = mkFetch('601.00')
    const res = await handleOrder(post(base), env, f, NOW)
    expect(res.status).toBe(200)
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toContain('/botT/sendMessage')
    const text: string = calls[0].body.text
    expect(text).toContain('OD-7K3Q9Z')
    expect(text).toContain('100 USDT')
    expect(text).toContain('@alice &lt;b&gt;')
    expect(text).toContain('✅ within')
    expect(text).toContain('valid at submission')
  })
  it('flags a quote that deviates from the server price', async () => {
    const { f, calls } = mkFetch('300.00')
    await handleOrder(post(base), env, f, NOW)
    expect(calls[0].body.text).toContain('QUOTE DEVIATES')
  })
  it('flags when the server price is unavailable and when submitted after expiry', async () => {
    const { f, calls } = mkFetch(null)
    await handleOrder(post(base), env, f, () => base.expiresAt + 1)
    expect(calls[0].body.text).toContain('server price unavailable')
    expect(calls[0].body.text).toContain('expired at submission')
  })
  it('rejects tampered math (BNB does not match price/spread/amount)', async () => {
    const { f } = mkFetch('600')
    const res = await handleOrder(post({ ...base, bnbWei: '1000000000000' }), env, f, NOW)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'inconsistent_quote' })
  })
  it('rejects bad origin, method, content-type, size, JSON, schema, honeypot', async () => {
    const { f, calls } = mkFetch('600')
    expect((await handleOrder(post(base, { origin: 'https://evil.test' }), env, f, NOW)).status).toBe(403)
    expect((await handleOrder(new Request('https://otc.test/api/orders'), env, f, NOW)).status).toBe(405)
    expect((await handleOrder(post(base, { 'content-type': 'text/plain' }), env, f, NOW)).status).toBe(415)
    expect((await handleOrder(post('x'.repeat(5000)), env, f, NOW)).status).toBe(413)
    expect((await handleOrder(post('{nope'), env, f, NOW)).status).toBe(400)
    expect((await handleOrder(post({ ...base, receiveAddress: '0x12' }), env, f, NOW)).status).toBe(400)
    expect((await handleOrder(post({ ...base, company: 'bot' }), env, f, NOW)).status).toBe(400)
    expect(calls).toHaveLength(0)
  })
  it('reports misconfiguration and delivery failure without leaking details', async () => {
    const { f } = mkFetch('600')
    expect((await handleOrder(post(base), { ALLOWED_ORIGIN: env.ALLOWED_ORIGIN }, f, NOW)).status).toBe(500)
    const bad = mkFetch('600', false)
    const res = await handleOrder(post(base), env, bad.f, NOW)
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ error: 'delivery_failed' })
  })
  it('dry-run mode succeeds without Telegram', async () => {
    const { f, calls } = mkFetch('600')
    const res = await handleOrder(post(base), { ORDER_DRY_RUN: '1' }, f, NOW)
    expect(res.status).toBe(200)
    expect(calls).toHaveLength(0)
  })
})
