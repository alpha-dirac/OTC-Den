import { Link } from 'react-router-dom'
import { env } from '../config'
import { AddressChip } from './AddressChip'

export function Footer() {
  return (
    <footer className="mt-12 border-t border-base-content/10 bg-base-100/60 pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-6xl space-y-3 px-4 py-6 text-xs text-base-content/70">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <AddressChip address={env.depositAddress} label="Official deposit address" />
        </div>
        <p>
          Only ever send BNB to the address shown on your order page, and check it matches this footer
          {env.supportUrl ? ' and our official support channel' : ''}. We will never ask for your seed phrase or private keys.
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {env.supportUrl && <a className="link" href={env.supportUrl} target="_blank" rel="noopener noreferrer">Support</a>}
          <Link className="link" to="/terms">Terms &amp; risk disclosure</Link>
        </div>
        <p>Crypto transactions are irreversible. Orders are verified and delivered manually.</p>
      </div>
    </footer>
  )
}
