import { useState } from 'react'
import { Link } from 'react-router-dom'
import { explorer } from '../config'
import { formatBnb } from '../lib/pricing'
import { orderStore, useStoredOrders } from '../lib/orderStore'
import { fmtUsdt, shortAddr } from '../lib/format'

export default function Orders() {
  const orders = useStoredOrders()
  const [confirming, setConfirming] = useState<string>()

  return (
    <div className="mx-auto max-w-4xl px-4 pt-8 sm:pt-12">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Your orders</h1>
      <p className="mt-2 text-sm text-base-content/65">
        Saved on this device only. “Submitted” means we have your payment details and will verify it manually; we'll deliver USDT to the address you gave.
      </p>

      <div className="mt-6">
        {orders.length === 0 ? (
          <div className="rounded-md border border-base-content/15 bg-base-100 p-6 text-base-content/70">
            No orders on this device yet. <Link className="link" to="/">Buy USDT</Link>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-md border border-base-content/15 bg-base-100">
            <table className="table">
              <thead>
                <tr><th>Ref</th><th>Date</th><th className="text-right">USDT</th><th className="text-right">BNB</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.ref}>
                    <td className="num whitespace-nowrap">{o.ref}</td>
                    <td className="whitespace-nowrap">{new Date(o.quotedAt).toLocaleString()}</td>
                    <td className="num text-right">{fmtUsdt(o.usdt)}</td>
                    <td className="num text-right">{formatBnb(BigInt(o.bnbWei))}</td>
                    <td>
                      {o.status === 'submitted' ? (
                        <span className="badge badge-success badge-soft">Submitted</span>
                      ) : (
                        <span className="badge badge-warning badge-soft">Awaiting payment</span>
                      )}
                      <div className="num mt-1 text-xs text-base-content/55">→ {shortAddr(o.receiveAddress)}</div>
                      {o.txHash && <a className="link num text-xs" href={`${explorer}/tx/${o.txHash}`} target="_blank" rel="noopener noreferrer">tx {o.txHash.slice(0, 8)}…</a>}
                    </td>
                    <td className="whitespace-nowrap text-right">
                      <Link className="btn btn-sm btn-outline" to={`/pay/${o.ref}`}>{o.status === 'submitted' ? 'Open' : 'Resume'}</Link>
                      {confirming === o.ref ? (
                        <button className="btn btn-sm btn-error ml-2" onClick={() => { orderStore.remove(o.ref); setConfirming(undefined) }}>Confirm remove</button>
                      ) : (
                        <button className="btn btn-sm btn-ghost ml-2" onClick={() => setConfirming(o.ref)} aria-label={`Remove order ${o.ref} from this device`}>Remove</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
