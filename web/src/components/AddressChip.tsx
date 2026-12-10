import { explorer } from '../config'
import { shortAddr } from '../lib/format'
import { CopyButton } from './CopyButton'

export function AddressChip({ address, label }: { address: string; label: string }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-xs">
      <span className="text-base-content/60">{label}</span>
      <a className="link num" href={`${explorer}/address/${address}`} target="_blank" rel="noopener noreferrer" title={address}>
        {shortAddr(address)}
      </a>
      <CopyButton value={address} label={label} className="btn btn-ghost btn-xs" />
    </span>
  )
}
