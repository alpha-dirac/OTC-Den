import { z } from 'zod'
import { isValidBscAddress } from './address'

export const REF_RE = /^OD-[0-9A-HJKMNP-TV-Z]{6}$/

/** Order as stored on the device and as submitted to the admin endpoint. */
export const orderSchema = z.object({
  ref: z.string().regex(REF_RE),
  usdt: z.number().int().min(1).max(1_000_000),
  bnbWei: z.string().regex(/^\d{1,30}$/),
  priceScaled: z.string().regex(/^\d{1,20}$/), // USDT per BNB, scaled 1e8
  spreadBps: z.number().int().min(0).max(1000),
  quotedAt: z.number().int().positive(),
  expiresAt: z.number().int().positive(),
  receiveAddress: z.string().refine(isValidBscAddress, 'Invalid BSC address'),
  contact: z.string().trim().max(100).optional(),
  txHash: z.string().regex(/^0x[a-fA-F0-9]{64}$/).optional(),
  status: z.enum(['awaiting_payment', 'submitted']),
})
export type Order = z.infer<typeof orderSchema>

/** What the browser POSTs to /api/orders once the user says they've paid. */
export const submitPayloadSchema = z.strictObject({
  ref: orderSchema.shape.ref,
  usdt: orderSchema.shape.usdt,
  bnbWei: orderSchema.shape.bnbWei,
  priceScaled: orderSchema.shape.priceScaled,
  spreadBps: orderSchema.shape.spreadBps,
  quotedAt: orderSchema.shape.quotedAt,
  expiresAt: orderSchema.shape.expiresAt,
  receiveAddress: orderSchema.shape.receiveAddress,
  contact: orderSchema.shape.contact,
  txHash: z.string().regex(/^0x[a-fA-F0-9]{64}$/),
  company: z.string().max(0).optional(), // honeypot: real users never fill this
})
export type SubmitPayload = z.infer<typeof submitPayloadSchema>

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ' // Crockford base32: no I, L, O, U
export function newRef(): string {
  const b = crypto.getRandomValues(new Uint8Array(6))
  return 'OD-' + Array.from(b, (x) => ALPHABET[x % 32]).join('')
}
