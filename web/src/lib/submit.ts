import type { SubmitPayload } from './orderSchema'

export async function submitOrder(endpoint: string, payload: SubmitPayload): Promise<void> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`submit_failed_${res.status}`)
}

/** Plain-text summary users can copy/send to support if the form can't reach us. */
export function orderSummary(p: SubmitPayload): string {
  return [
    `OTC-Den order ${p.ref}`,
    `Buy: ${p.usdt} USDT (BEP-20)`,
    `Receive address: ${p.receiveAddress}`,
    `Payment tx hash: ${p.txHash}`,
    p.contact ? `Contact: ${p.contact}` : '',
  ].filter(Boolean).join('\n')
}
