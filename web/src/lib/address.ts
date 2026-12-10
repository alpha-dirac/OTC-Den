import { keccak_256 } from '@noble/hashes/sha3.js'

const HEX40 = /^0x[0-9a-fA-F]{40}$/
const ZERO = '0x0000000000000000000000000000000000000000'

/** EIP-55 mixed-case checksum encoding. */
export function toChecksumAddress(addr: string): string {
  const lower = addr.slice(2).toLowerCase()
  const hash = keccak_256(new TextEncoder().encode(lower))
  let out = '0x'
  for (let i = 0; i < 40; i++) {
    const nibble = (hash[i >> 1] >> (i % 2 === 0 ? 4 : 0)) & 0xf
    out += nibble >= 8 ? lower[i].toUpperCase() : lower[i]
  }
  return out
}

export type AddressCheck = 'ok' | 'format' | 'checksum' | 'zero'

/**
 * Validates a BNB Smart Chain (EVM) address. All-lowercase / all-uppercase are accepted (no
 * checksum info); mixed case must match EIP-55 so typos in copied addresses are caught.
 */
export function checkBscAddress(a: string): AddressCheck {
  if (!HEX40.test(a)) return 'format'
  if (a.toLowerCase() === ZERO) return 'zero'
  const body = a.slice(2)
  if (body === body.toLowerCase() || body === body.toUpperCase()) return 'ok'
  return toChecksumAddress(a) === a ? 'ok' : 'checksum'
}

export const isValidBscAddress = (a: string) => checkBscAddress(a) === 'ok'

/** Accepts a raw tx hash or a pasted explorer link; returns the 0x…64-hex hash or undefined. */
export function extractTxHash(input: string): `0x${string}` | undefined {
  const m = input.trim().match(/0x[a-fA-F0-9]{64}/)
  return m ? (m[0] as `0x${string}`) : undefined
}
