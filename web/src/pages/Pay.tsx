import { useId, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { env, explorer, NETWORK_LABEL } from '../config'
import { useNow } from '../hooks/useNow'
import { extractTxHash } from '../lib/address'
import { effectiveRate, formatBnb } from '../lib/pricing'
import { orderStore, useStoredOrders } from '../lib/orderStore'
import { submitPayloadSchema, type Order } from '../lib/orderSchema'
import { orderSummary, submitOrder } from '../lib/submit'
import { fmtCountdown, fmtUsdt } from '../lib/format'
import { CopyButton } from '../components/CopyButton'
import { Qr } from '../components/Qr'
import { Stepper } from '../components/Stepper'

function Field({ label, value, mono = true, children }: { label: string; value: string; mono?: boolean; children?: React.ReactNode }) {
  return (
    <div className="border-b border-base-content/10 py-3 last:border-0">
      <div className="text-xs uppercase tracking-widest text-base-content/55">{label}</div>
      <div className="mt-1 flex items-start justify-between gap-3">
        <div className={`${mono ? 'num' : ''} break-all text-lg`}>{value}</div>
        {children}
      </div>
    </div>
  )
}

export default function Pay() {
  const { ref = '' } = useParams()
  useStoredOrders() // re-render when the stored order changes
  const order = orderStore.get(ref)
  const now = useNow(1000)
  const navigate = useNavigate()

  const hashId = useId()
  const [hashInput, setHashInput] = useState('')
  const [company, setCompany] = useState('') // honeypot
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [failedPayload, setFailedPayload] = useState<ReturnType<typeof submitPayloadSchema.parse>>()

  if (!order) {
    return (
      <div className="mx-auto max-w-xl px-4 pt-12">
        <h1 className="text-2xl font-semibold">Order not found on this device</h1>
        <p className="mt-3 text-base-content/70">Order details are saved only in this browser. If you already paid, contact support with your reference and payment transaction hash.</p>
        <div className="mt-5 flex gap-3">
          <Link className="btn btn-primary" to="/">Start a new order</Link>
          {env.supportUrl && <a className="btn btn-outline" href={env.supportUrl} target="_blank" rel="noopener noreferrer">Contact support</a>}
        </div>
      </div>
    )
  }

  const o: Order = order
  const bnbWei = BigInt(o.bnbWei)
  const bnb = formatBnb(bnbWei)
  const remaining = o.expiresAt - now
  const expired = remaining <= 0
  const submitted = o.status === 'submitted'
  const rate = effectiveRate(BigInt(o.priceScaled), BigInt(o.spreadBps)).toFixed(2)

  const onSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault()
    setError(undefined)
    const txHash = extractTxHash(hashInput)
    if (!txHash) return setError('Paste the transaction hash (0x + 64 characters) or the BscScan link of your payment.')
    const parsed = submitPayloadSchema.safeParse({
      ref: o.ref, usdt: o.usdt, bnbWei: o.bnbWei, priceScaled: o.priceScaled, spreadBps: o.spreadBps,
      quotedAt: o.quotedAt, expiresAt: o.expiresAt, receiveAddress: o.receiveAddress, contact: o.contact, txHash, company,
    })
    if (!parsed.success) return setError('Something is wrong with this order. Start a new one.')
    setBusy(true)
    try {
      await submitOrder(env.orderEndpoint, parsed.data)
      orderStore.upsert({ ...o, txHash, status: 'submitted' })
    } catch {
      setFailedPayload(parsed.data)
      setError('We could not reach the order desk. Your payment is safe on-chain. Retry, or send the summary below to support.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 sm:pt-12">
      <Stepper current={submitted ? 3 : 2} />

      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {submitted ? 'Order received' : `Send ${bnb} BNB`}
        </h1>
        <span className="num rounded-sm border border-base-content/20 px-2 py-1 text-sm">Ref {o.ref}</span>
      </div>

      {submitted ? (
        <div className="mt-6 space-y-4">
          <div className="alert alert-success alert-soft" role="status">
            <span>
              Thanks. We have your payment details for <strong className="num">{fmtUsdt(o.usdt)} USDT</strong>. We will verify the transaction on-chain
              and send USDT to <span className="num break-all">{o.receiveAddress}</span>. {env.processingNote}
            </span>
          </div>
          {o.txHash && (
            <p className="text-sm">Your payment: <a className="link num break-all" href={`${explorer}/tx/${o.txHash}`} target="_blank" rel="noopener noreferrer">{o.txHash.slice(0, 12)}…{o.txHash.slice(-8)}</a></p>
          )}
          <p className="text-sm text-base-content/70">Keep your reference <strong className="num">{o.ref}</strong>. If anything looks wrong, message support with it.</p>
          <div className="flex gap-3">
            <Link className="btn btn-primary" to="/orders">View orders</Link>
            <Link className="btn btn-outline" to="/">Buy more</Link>
            {env.supportUrl && <a className="btn btn-outline" href={env.supportUrl} target="_blank" rel="noopener noreferrer">Support</a>}
          </div>
        </div>
      ) : (
        <>
          <section className="card mt-6 border border-base-content/15 bg-base-100" aria-labelledby="pay-h">
            <div className="card-body gap-0 p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="pay-h" className="text-xs font-medium uppercase tracking-widest text-base-content/60">3 · Send this exact payment</h2>
                <span className={`badge ${expired ? 'badge-error' : remaining < 120_000 ? 'badge-warning' : 'badge-success'} badge-soft num`} role="timer" aria-live="off">
                  {expired ? 'Quote expired' : `Rate locked ${fmtCountdown(remaining)}`}
                </span>
              </div>

              <div className="mt-2 grid gap-5 sm:grid-cols-[1fr_auto]">
                <div>
                  <Field label="Network" value={NETWORK_LABEL} mono={false} />
                  <Field label="Amount to send (BNB)" value={bnb}>
                    <CopyButton value={bnb} label="BNB amount" />
                  </Field>
                  <Field label="To this address" value={env.depositAddress}>
                    <CopyButton value={env.depositAddress} label="deposit address" />
                  </Field>
                  <Field label="You will receive" value={`${fmtUsdt(o.usdt)} USDT`} mono={false} />
                  <p className="pt-2 text-xs text-base-content/60">Rate {rate} USDT per BNB · sent to <span className="num break-all">{o.receiveAddress}</span></p>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <Qr value={env.depositAddress} />
                  <span className="text-xs text-base-content/60">Scan to copy the address</span>
                </div>
              </div>

              <ul className="mt-4 space-y-1.5 rounded-sm border border-warning/40 bg-warning/10 p-3 text-sm">
                <li>• Send <strong>BNB on BNB Smart Chain (BEP-20)</strong> only. Other coins or networks are lost.</li>
                <li>• Send at least the amount above in one transaction. Less than shown may be refunded minus fees or re-priced.</li>
                <li>• Check the address matches the footer of this site before you confirm in your wallet.</li>
                {expired && <li className="font-medium">• This quote expired. If you have already paid, submit your hash below. Otherwise <Link className="link" to="/">start a new order</Link> and do not send funds for this one.</li>}
              </ul>
            </div>
          </section>

          <form onSubmit={onSubmit} className="card mt-6 border border-base-content/15 bg-base-100" noValidate>
            <div className="card-body gap-0 p-5 sm:p-7">
              <h2 className="text-xs font-medium uppercase tracking-widest text-base-content/60">4 · After you've paid, confirm here</h2>
              <label htmlFor={hashId} className="mt-3 text-sm font-medium">Transaction hash (TxID) of your payment</label>
              <input
                id={hashId}
                className="input input-lg num mt-1 w-full"
                placeholder="0x… or paste the BscScan link"
                value={hashInput}
                onChange={(e) => setHashInput(e.target.value)}
                autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                aria-describedby={`${hashId}-hint`}
              />
              <p id={`${hashId}-hint`} className="mt-1 text-xs text-base-content/60">Find it in your wallet's transaction details after sending. We use it to find your payment.</p>

              {/* honeypot: hidden from people, tempting to bots */}
              <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden>
                <label>Company<input tabIndex={-1} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} /></label>
              </div>

              <div aria-live="polite" className="mt-3">
                {error && <div className="alert alert-error alert-soft text-sm" role="alert"><span>{error}</span></div>}
              </div>

              {failedPayload && (
                <div className="mt-3 rounded-sm border border-base-content/20 bg-base-200 p-3 text-sm">
                  <pre className="num whitespace-pre-wrap break-all text-xs">{orderSummary(failedPayload)}</pre>
                  <div className="mt-2 flex gap-2">
                    <CopyButton value={orderSummary(failedPayload)} label="order summary" />
                    {env.supportUrl && <a className="btn btn-outline btn-sm" href={env.supportUrl} target="_blank" rel="noopener noreferrer">Open support</a>}
                  </div>
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-lg mt-4 w-full" disabled={busy}>
                {busy ? <span className="loading loading-dots" /> : "I've sent the payment"}
              </button>
              <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => navigate('/orders')}>Pay later (find this order under Orders)</button>
            </div>
          </form>
        </>
      )}
    </div>
  )
}
