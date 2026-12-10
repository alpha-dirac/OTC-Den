import { describe, expect, it } from 'vitest'
import { checkBscAddress, extractTxHash, isValidBscAddress, toChecksumAddress } from './address'

// Test vectors from EIP-55
const VALID = [
  '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed',
  '0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359',
  '0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB',
  '0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb',
]

describe('address', () => {
  it.each(VALID)('accepts checksummed %s', (a) => expect(isValidBscAddress(a)).toBe(true))
  it.each(VALID)('accepts lowercase %s', (a) => expect(isValidBscAddress(a.toLowerCase())).toBe(true))
  it.each(VALID)('checksum encoder reproduces %s', (a) => expect(toChecksumAddress(a.toLowerCase())).toBe(a))

  it('rejects a single flipped-case typo', () => {
    const bad = VALID[0].replace('aAeb', 'AAeb')
    expect(checkBscAddress(bad)).toBe('checksum')
  })
  it.each(['', '0x', '0x123', 'abc', '5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed', '0xZZAeb6053F3E94C9b9A09f33669435E7Ef1BeAed', ' 0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'])(
    'rejects malformed %j',
    (a) => expect(checkBscAddress(a)).toBe('format'),
  )
  it('rejects the zero address', () => {
    expect(checkBscAddress('0x0000000000000000000000000000000000000000')).toBe('zero')
  })
  it('extracts tx hash from raw input or explorer link', () => {
    const h = '0x' + 'ab'.repeat(32)
    expect(extractTxHash(h)).toBe(h)
    expect(extractTxHash(`https://bscscan.com/tx/${h}`)).toBe(h)
    expect(extractTxHash('0x123')).toBeUndefined()
  })
})
