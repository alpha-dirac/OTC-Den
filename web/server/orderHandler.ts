/**
 * Order intake. Receives an "I've paid" submission and forwards it to the admin (Telegram).
 * No database: the admin verifies every order manually on-chain. Platform-neutral (Request -> Response),
 * wrapped by api/orders.ts (Vercel) and functions/api/orders.ts (Cloudflare Pages).
 *
 * Env (server-side secrets; NEVER prefix with VITE_):
 *   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID  where to send orders
 *   ALLOWED_ORIGIN                        e.g. https://otc-den.example  (recommended)
 *   DEPOSIT_ADDRESS                       optional; shown in the admin message for a one-glance check
 *   ORDER_DRY_RUN=1                       log instead of sending (local dev only)
 */
import { submitPayloadSchema } from '../src/lib/orderSchema'
import { bnbWeiForUsdt, formatBnb, formatPrice, parsePrice, effectiveRate } from '../src/lib/pricing'

export type Env = Record<string, string | undefined>

const MAX_BODY = 4_096
const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Independent server-side price (Binance market-data host). Best effort; used only to flag tampering. */
async function serverPrice(fetchFn: typeof fetch): Promise<bigint | null> {
  try {
    const r = await fetchFn('https://data-api.binance.vision/api/v3/ticker/price?symbol=BNBUSDT', { signal: AbortSignal.timeout(4000) })
    if (!r.ok) return null
    return parsePrice(((await r.json()) as { price?: string }).price ?? '')
  } catch {
    return null
  }
}

export async function handleOrder(req: Request, env: Env, fetchFn: typeof fetch = fetch, now: () => number = Date.now): Promise<Response> {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' })

  if (env.ALLOWED_ORIGIN) {
    const origin = req.headers.get('origin')
    if (origin !== env.ALLOWED_ORIGIN) return json(403, { error: 'forbidden' })
  }
  if (!(req.headers.get('content-type') ?? '').includes('application/json')) return json(415, { error: 'unsupported_media_type' })

  const text = await req.text()
  if (text.length > MAX_BODY) return json(413, { error: 'too_large' })

  let body: unknown
  try { body = JSON.parse(text) } catch { return json(400, { error: 'bad_json' }) }
  const parsed = submitPayloadSchema.safeParse(body)
  if (!parsed.success) return json(400, { error: 'invalid_order' })
  const o = parsed.data

  // Internal consistency: the quoted BNB must follow from the quoted price/spread/amount.
  const price = BigInt(o.priceScaled)
  const expected = bnbWeiForUsdt(BigInt(o.usdt), price, BigInt(o.spreadBps))
  if (expected === 0n || expected !== BigInt(o.bnbWei)) return json(400, { error: 'inconsistent_quote' })
  if (o.expiresAt <= o.quotedAt || o.expiresAt - o.quotedAt > 2 * 60 * 60_000) return json(400, { error: 'invalid_quote_window' })

  // Flags for the human reviewer (never silently trusted).
  const t = now()
  const sp = await serverPrice(fetchFn)
  let priceCheck = '⚪ server price unavailable: verify the rate manually'
  if (sp) {
    const dev = ((price > sp ? price - sp : sp - price) * 10_000n) / sp
    const pct = (Number(dev) / 100).toFixed(2)
    priceCheck = dev > 100n ? `⚠️ QUOTE DEVIATES ${pct}% FROM SERVER PRICE (${formatPrice(sp)}): possible tampering` : `✅ within ${pct}% of server price (${formatPrice(sp)})`
  }
  const submittedLate = t > o.expiresAt
  const rate = effectiveRate(price, BigInt(o.spreadBps)).toFixed(2)

  const msg = [
    `🆕 <b>OTC-Den order</b> <code>${o.ref}</code>`,
    ``,
    `Buy: <b>${o.usdt} USDT</b> (BEP-20)`,
    `Expected BNB: <b>${formatBnb(BigInt(o.bnbWei))}</b>`,
    `Quote: ${formatPrice(price)} × (1 − ${(o.spreadBps / 100).toFixed(2)}%) = ${rate} USDT/BNB`,
    `Quote valid until: ${new Date(o.expiresAt).toISOString()} ${submittedLate ? '(⛔ expired at submission)' : '(✅ valid at submission)'}`,
    `Server price check: ${priceCheck}`,
    ``,
    `Send USDT to: <code>${o.receiveAddress}</code>`,
    `Payment tx: <code>${o.txHash}</code>`,
    `https://bscscan.com/tx/${o.txHash}`,
    o.contact ? `Contact: ${esc(o.contact)}` : `Contact: (none given)`,
    ``,
    `<b>Verify before sending:</b> tx succeeded on BSC · native BNB · to ${env.DEPOSIT_ADDRESS ? `<code>${env.DEPOSIT_ADDRESS}</code>` : 'our deposit address'} · amount ≥ expected · block time ≤ quote expiry · enough confirmations · hash not used by another order.`,
  ].join('\n')

  if (env.ORDER_DRY_RUN === '1') {
    console.log('[orders:dry-run]\n' + msg)
    return json(200, { ok: true, ref: o.ref })
  }
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return json(500, { error: 'not_configured' })

  try {
    const r = await fetchFn(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: msg, parse_mode: 'HTML', disable_web_page_preview: true }),
      signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) return json(502, { error: 'delivery_failed' })
  } catch {
    return json(502, { error: 'delivery_failed' })
  }
  return json(200, { ok: true, ref: o.ref })
}
