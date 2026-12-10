import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { env } from '../config'
import { usePrice } from '../hooks/usePrice'
import { useNow } from '../hooks/useNow'
import { checkBscAddress, toChecksumAddress } from '../lib/address'
import { bnbWeiForUsdt, effectiveRate, formatBnb, formatPrice } from '../lib/pricing'
import { fetchPrice, priceErrorMessage } from '../lib/priceSources'
import { newRef, type Order } from '../lib/orderSchema'
import { orderStore } from '../lib/orderStore'
import { fmtUsdt } from '../lib/format'
import { Stepper } from '../components/Stepper'

const ADDRESS_ERRORS = {
  format: 'Enter a valid BNB Smart Chain address: 0x followed by 40 letters/numbers.',
  checksum: 'This address looks mistyped (checksum mismatch). Re-copy it from your wallet.',
  zero: 'That is the burn address. Enter your own wallet address.',
} as const

export default function Buy() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const price = usePrice()
  const now = useNow(1000)
  const addrId = useId()
  const contactId = useId()

  const [step, setStep] = useState<'amount' | 'address'>('amount')
  const [usdt, setUsdt] = useState<number>()
  const [address, setAddress] = useState('')
  const [contact, setContact] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [touched, setTouched] = useState(false)
  const [locking, setLocking] = useState(false)
  const [lockError, setLockError] = useState<string>()

  const p = price.data?.price
  const spread = BigInt(env.spreadBps)
  const ageSec = price.data ? Math.max(0, Math.floor((now - price.data.at) / 1000)) : 0

  const addr = address.trim()
  const addrCheck = addr === '' ? undefined : checkBscAddress(addr)
  const sameAsDeposit = addr.toLowerCase() === env.depositAddress.toLowerCase()
  const addrError = !touched ? undefined : addr === '' ? ADDRESS_ERRORS.format : addrCheck && addrCheck !== 'ok' ? ADDRESS_ERRORS[addrCheck] : sameAsDeposit ? 'That is our deposit address. Enter YOUR wallet address to receive USDT.' : undefined
  const addressOk = addrCheck === 'ok' && !sameAsDeposit

  const lock = async () => {
    if (!usdt || !addressOk) return
    setLocking(true)
    setLockError(undefined)
    try {
      // Always lock against a fresh price, never a cached one.
      const fresh = await qc.fetchQuery({ queryKey: ['bnb-price'], queryFn: () => fetchPrice(), staleTime: 0 })
      const bnbWei = bnbWeiForUsdt(BigInt(usdt), fresh.price, spread)
      if (bnbWei === 0n) throw new Error('bad quote')
      const t = Date.now()
      const order: Order = {
        ref: newRef(),
        usdt,
        bnbWei: bnbWei.toString(),
        priceScaled: fresh.price.toString(),
        spreadBps: env.spreadBps,
        quotedAt: t,
        expiresAt: t + env.quoteMinutes * 60_000,
        receiveAddress: toChecksumAddress(addr),
        contact: contact.trim() || undefined,
        status: 'awaiting_payment',
      }
      orderStore.upsert(order)
      navigate(`/pay/${order.ref}`)
    } catch (e) {
      setLockError(priceErrorMessage(e))
    } finally {
      setLocking(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 sm:pt-12">
      <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
        Buy USDT with BNB.<br />
        <span className="text-primary">Pay once, we deliver by hand.</span>
      </h1>
      <p className="mt-4 text-base-content/70">
        Pick an amount, tell us where to send it, then pay the exact BNB shown. We verify your payment on-chain and send USDT
        (BEP-20) to your wallet. No wallet connection needed.
      </p>

      <div className="mt-8"><Stepper current={step === 'amount' ? 0 : 1} /></div>

      <div className="card mt-6 border border-base-content/15 bg-base-100">
        <div className="card-body p-5 sm:p-7">
          {step === 'amount' && (
            <>
              <h2 className="text-xs font-medium uppercase tracking-widest text-base-content/60">1 · How much USDT do you want?</h2>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup" aria-label="USDT amount">
                {env.amounts.map((a) => {
                  const sel = usdt === a
                  return (
                    <button
                      key={a}
                      type="button"
                      role="radio"
                      aria-checked={sel}
                      onClick={() => setUsdt(a)}
                      className={`rounded-md border p-4 text-left transition-colors ${sel ? 'border-primary bg-primary/10 ring-2 ring-primary' : 'border-base-content/20 hover:border-base-content/50'}`}
                    >
                      <div className="num text-2xl font-medium">{fmtUsdt(a)}<span className="ml-1 text-sm text-base-content/60">USDT</span></div>
                      <div className="num mt-1 text-xs text-base-content/65">{p ? `≈ ${formatBnb(bnbWeiForUsdt(BigInt(a), p, spread))} BNB` : '…'}</div>
                    </button>
                  )
                })}
              </div>

              <div className="mt-4 min-h-12 text-sm" aria-live="polite">
                {price.isError && (
                  <div className="alert alert-error alert-soft">
                    <span>{priceErrorMessage(price.error)}</span>
                    <button className="btn btn-sm" onClick={() => price.refetch()}>Retry</button>
                  </div>
                )}
                {price.isLoading && <span className="loading loading-dots" aria-label="Loading price" />}
                {p && !price.isError && (
                  <p className="text-base-content/70">
                    Live rate: <span className="num text-base-content">1 BNB = {effectiveRate(p, spread).toFixed(2)} USDT</span>
                    <span className="text-base-content/55"> (market {formatPrice(p)} − {(env.spreadBps / 100).toFixed(2)}% fee) · updated {ageSec}s ago</span>
                  </p>
                )}
              </div>

              <button className="btn btn-primary btn-lg mt-2 w-full" disabled={!usdt || !p} onClick={() => setStep('address')}>
                {usdt ? `Continue with ${fmtUsdt(usdt)} USDT` : 'Choose an amount'}
              </button>
            </>
          )}

          {step === 'address' && usdt && (
            <>
              <h2 className="text-xs font-medium uppercase tracking-widest text-base-content/60">2 · Where should we send your {fmtUsdt(usdt)} USDT?</h2>

              <label htmlFor={addrId} className="mt-4 text-sm font-medium">Your BNB Smart Chain wallet address</label>
              <input
                id={addrId}
                className={`input input-lg num mt-1 w-full ${touched && addrError ? 'input-error' : ''}`}
                placeholder="0x…"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                onBlur={() => setTouched(true)}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                aria-invalid={!!addrError}
                aria-describedby={`${addrId}-hint`}
              />
              <p id={`${addrId}-hint`} className={`mt-1 min-h-5 text-xs ${addrError ? 'text-error' : 'text-base-content/60'}`}>
                {addrError ?? (addressOk ? '✓ Looks valid' : 'Paste the address from your wallet (e.g. Trust Wallet → BNB Smart Chain → Receive).')}
              </p>

              <label htmlFor={contactId} className="mt-3 text-sm font-medium">Telegram or email <span className="font-normal text-base-content/60">(optional, so we can reach you about this order)</span></label>
              <input id={contactId} className="input mt-1 w-full" value={contact} maxLength={100} onChange={(e) => setContact(e.target.value)} autoComplete="off" placeholder="@username or you@example.com" />

              <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" className="checkbox checkbox-primary mt-0.5" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                <span>I confirm this address is on <strong>BNB Smart Chain (BEP-20)</strong> and that I control it. USDT sent to a wrong or unsupported address cannot be recovered.</span>
              </label>

              {lockError && <div className="alert alert-error alert-soft mt-4 text-sm" role="alert"><span>{lockError}</span></div>}

              <div className="mt-5 flex gap-3">
                <button className="btn btn-outline" onClick={() => setStep('amount')} disabled={locking}>Back</button>
                <button
                  className="btn btn-primary flex-1"
                  disabled={!addressOk || !confirmed || locking}
                  onClick={() => { setTouched(true); void lock() }}
                >
                  {locking ? <span className="loading loading-dots" /> : 'Lock rate & continue to payment'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
