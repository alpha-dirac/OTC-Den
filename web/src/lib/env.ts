import { z } from 'zod'
import { isValidBscAddress } from './address'

const csvInts = z
  .string()
  .default('50,100,250,500,1000,2500,5000')
  .transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean).map(Number))
  .refine((a) => a.length >= 1 && a.length <= 12 && a.every((n) => Number.isInteger(n) && n >= 1 && n <= 1_000_000), {
    message: 'must be 1–12 comma-separated whole numbers between 1 and 1,000,000',
  })

const schema = z.object({
  VITE_DEPOSIT_ADDRESS: z.string().refine(isValidBscAddress, 'must be a valid BSC (0x…) address'),
  VITE_AVAILABLE_USDT: csvInts,
  VITE_SPREAD_BPS: z.string().default('100').transform(Number).pipe(z.number().int().min(0).max(1000)),
  VITE_QUOTE_MINUTES: z.string().default('15').transform(Number).pipe(z.number().int().min(5).max(60)),
  VITE_ORDER_ENDPOINT: z.string().default('/api/orders'),
  VITE_PROCESSING_NOTE: z.string().default('Orders are verified and sent manually, usually within 30 minutes.'),
  VITE_SUPPORT_URL: z.string().optional().or(z.literal('')),
  VITE_SITE_URL: z.string().url().optional().or(z.literal('')),
})

export type Env = {
  depositAddress: string
  amounts: number[]
  spreadBps: number
  quoteMinutes: number
  orderEndpoint: string
  processingNote: string
  supportUrl: string | undefined
  siteUrl: string
}

/** Parses and validates env. Throws one readable error listing every problem (fail fast). */
export function parseEnv(raw: Record<string, unknown>): Env {
  const r = schema.safeParse(raw)
  if (!r.success) {
    throw new Error(`Invalid environment configuration:\n${r.error.issues.map((i) => `• ${i.path.join('.')}: ${i.message}`).join('\n')}`)
  }
  const v = r.data
  return {
    depositAddress: v.VITE_DEPOSIT_ADDRESS,
    amounts: [...new Set(v.VITE_AVAILABLE_USDT)].sort((a, b) => a - b),
    spreadBps: v.VITE_SPREAD_BPS,
    quoteMinutes: v.VITE_QUOTE_MINUTES,
    orderEndpoint: v.VITE_ORDER_ENDPOINT,
    processingNote: v.VITE_PROCESSING_NOTE,
    supportUrl: v.VITE_SUPPORT_URL || undefined,
    siteUrl: v.VITE_SITE_URL || 'https://otc-den.example',
  }
}
