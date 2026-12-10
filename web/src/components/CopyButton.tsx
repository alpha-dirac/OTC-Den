import { useState } from 'react'

export function CopyButton({ value, label, className = 'btn btn-outline btn-sm' }: { value: string; label: string; className?: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard can be blocked in some in-app browsers; the value is still selectable on screen */
    }
  }
  return (
    <button type="button" className={className} onClick={copy} aria-label={`Copy ${label}`}>
      <span aria-live="polite">{copied ? 'Copied ✓' : 'Copy'}</span>
    </button>
  )
}
