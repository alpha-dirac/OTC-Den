import { parseEnv } from '../lib/env'

export const env = parseEnv(import.meta.env as Record<string, unknown>)
export const explorer = 'https://bscscan.com'
export const NETWORK_LABEL = 'BNB Smart Chain (BEP-20)'
